import { guardCors } from "../server/cors.js";
import { assertUserRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizeEmail, sanitizeUuid } from "../server/inputSanitizer.js";
import {
  PAYPAL_PLAN_ID_BY_PLAN,
  getBaseUrl,
  getPayPalAccessToken,
  getPayPalBaseUrl,
  getPayPalErrorMessage,
  normalizePlan,
  readBody,
} from "./paypal.js";

export default async function handler(req: any, res: any) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    const body = readBody(req);
    const plan = normalizePlan(body.plan);
    const userId = sanitizeUuid(body.userId);
    const email = sanitizeEmail(body.email);

    if (!plan) {
      res.status(400).json({ error: "Plan PayPal no valido." });
      return;
    }
    if (!userId) {
      res.status(400).json({ error: "Falta el usuario para crear el pago." });
      return;
    }
    await assertUserRateLimit(userId, "api:create-paypal-order");
    const planId = PAYPAL_PLAN_ID_BY_PLAN[plan];
    if (!planId) {
      res.status(500).json({ error: `Falta PAYPAL_${plan.toUpperCase()}_PLAN_ID en Vercel.` });
      return;
    }

    const baseUrl = getBaseUrl(req);
    const accessToken = await getPayPalAccessToken();
    const response = await fetch(`${getPayPalBaseUrl()}/v1/billing/subscriptions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: planId,
        custom_id: userId,
        subscriber: email ? { email_address: email } : undefined,
        application_context: {
          brand_name: "NotCooked",
          user_action: "PAY_NOW",
          return_url: `${baseUrl}/pricing?paypal=success&plan=${plan}`,
          cancel_url: `${baseUrl}/pricing?paypal=cancelled`,
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      res.status(500).json({ error: getPayPalErrorMessage(data, "No se pudo crear el pago con PayPal.") });
      return;
    }

    const approveLink = Array.isArray(data.links)
      ? data.links.find((link: { rel?: string }) => link.rel === "payer-action" || link.rel === "approve")
      : null;
    if (!approveLink?.href || typeof data.id !== "string") {
      res.status(500).json({ error: "PayPal no devolvio una URL de aprobacion." });
      return;
    }

    res.status(200).json({ id: data.id, url: approveLink.href, email });
  } catch (error) {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) {
      res.status(rateLimitStatus).json({ error: error instanceof Error ? error.message : "Demasiadas peticiones." });
      return;
    }
    res.status(500).json({ error: error instanceof Error ? error.message : "Error de PayPal." });
  }
}
