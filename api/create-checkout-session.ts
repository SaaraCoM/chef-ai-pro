import { guardCors } from "../server/cors.js";
import { assertUserRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizeCoupon, sanitizeEmail, sanitizeUuid } from "../server/inputSanitizer.js";
const PRICE_BY_PLAN: Record<string, string | undefined> = {
  monthly: process.env.STRIPE_MONTHLY_PRICE_ID,
  yearly: process.env.STRIPE_YEARLY_PRICE_ID,
};

function stripeModeLabel(): string {
  const secretKey = process.env.STRIPE_SECRET_KEY || "";
  if (secretKey.startsWith("sk_test_")) return "test";
  if (secretKey.startsWith("sk_live_")) return "live";
  return "desconocido";
}

function normalizeStripeError(message: string): string {
  if (message.toLowerCase().includes("no such price")) {
    const mode = stripeModeLabel();
    return `El Price ID de Stripe no pertenece al mismo modo que la clave usada. Ahora Vercel esta usando una STRIPE_SECRET_KEY de modo ${mode}. Configura STRIPE_MONTHLY_PRICE_ID y STRIPE_YEARLY_PRICE_ID con precios del mismo modo.`;
  }

  return message;
}

function getBaseUrl(req: any): string {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (host) return `${proto}://${host}`;
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  return "";
}

function readBody(req: any): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function normalizeCouponCode(value: unknown): string {
  return sanitizeCoupon(value);
}

async function retrievePromotionCodeId(code: string): Promise<string> {
  const params = new URLSearchParams();
  params.set("code", code);
  params.set("active", "true");
  params.set("limit", "1");

  const response = await fetch(`https://api.stripe.com/v1/promotion_codes?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "No se pudo validar el cupon en Stripe.");
  }

  const promotionCode = Array.isArray(data?.data) ? data.data[0] : null;
  if (!promotionCode?.id) {
    throw new Error("Cupon no valido en Stripe. Crea un Promotion Code activo con ese codigo.");
  }

  return promotionCode.id;
}

async function createCheckoutSession(params: URLSearchParams) {
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "No se pudo crear la sesion de pago.";
    throw new Error(normalizeStripeError(message));
  }
  return data;
}

export default async function handler(req: any, res: any) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      res.status(500).json({ error: "Falta STRIPE_SECRET_KEY en Vercel." });
      return;
    }

    const body = readBody(req);
    const plan = body.plan === "monthly" || body.plan === "yearly" ? body.plan : "";
    const userId = sanitizeUuid(body.userId);
    const email = sanitizeEmail(body.email);
    const couponCode = normalizeCouponCode(body.couponCode);
    const priceId = PRICE_BY_PLAN[plan];

    if (!userId) {
      res.status(400).json({ error: "Falta el usuario para crear el pago." });
      return;
    }
    await assertUserRateLimit(userId, "api:create-checkout-session");
    if (!priceId) {
      res.status(500).json({ error: `Falta el price id de Stripe para el plan ${plan}.` });
      return;
    }

    const baseUrl = getBaseUrl(req);
    const params = new URLSearchParams();
    params.set("mode", "subscription");
    params.set("line_items[0][price]", priceId);
    params.set("line_items[0][quantity]", "1");
    params.set("success_url", `${baseUrl}/pricing?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
    params.set("cancel_url", `${baseUrl}/pricing?checkout=cancelled`);
    params.set("client_reference_id", userId);
    if (!couponCode) {
      params.set("allow_promotion_codes", "true");
    }
    params.set("metadata[user_id]", userId);
    params.set("metadata[plan]", plan);
    params.set("subscription_data[metadata][user_id]", userId);
    params.set("subscription_data[metadata][plan]", plan);
    if (email) {
      params.set("customer_email", email);
      params.set("metadata[email]", email);
      params.set("subscription_data[metadata][email]", email);
    }
    if (couponCode) {
      params.set("metadata[coupon_code]", couponCode);
      params.set("subscription_data[metadata][coupon_code]", couponCode);
      params.set("discounts[0][promotion_code]", await retrievePromotionCodeId(couponCode));
    }

    const session = await createCheckoutSession(params);
    res.status(200).json({ url: session.url });
  } catch (error) {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) {
      res.status(rateLimitStatus).json({ error: error instanceof Error ? error.message : "Demasiadas peticiones." });
      return;
    }
    res.status(500).json({ error: error instanceof Error ? error.message : "Error de Stripe." });
  }
}
