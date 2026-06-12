import { guardCors } from "../server/cors.js";
import { assertUserRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizeEmail, sanitizeToken, sanitizeUuid } from "../server/inputSanitizer.js";
import {
  PAYPAL_PLAN_ID_BY_PLAN,
  activatePremium,
  getPayPalAccessToken,
  getPayPalBaseUrl,
  getPayPalErrorMessage,
  normalizePlan,
  readBody,
} from "./paypal.js";
import { hasSupabaseAdminEnv } from "../server/supabaseEnv.js";

export default async function handler(req: any, res: any) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    if (!hasSupabaseAdminEnv()) {
      res.status(500).json({ error: "Faltan variables de entorno de Supabase." });
      return;
    }

    const body = readBody(req);
    const subscriptionId = sanitizeToken(body.orderId, 128);
    const userId = sanitizeUuid(body.userId);
    const email = sanitizeEmail(body.email) || null;
    const plan = normalizePlan(body.plan);

    if (!subscriptionId || !userId || !plan) {
      res.status(400).json({ error: "Falta subscriptionId, userId o plan." });
      return;
    }
    await assertUserRateLimit(userId, "api:capture-paypal-order");

    const accessToken = await getPayPalAccessToken();
    const response = await fetch(`${getPayPalBaseUrl()}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      res.status(500).json({ error: getPayPalErrorMessage(data, "No se pudo capturar el pago de PayPal.") });
      return;
    }

    const customId = typeof data.custom_id === "string" ? data.custom_id : "";
    const planId = typeof data.plan_id === "string" ? data.plan_id : "";
    if (data.status !== "ACTIVE" || customId !== userId || planId !== PAYPAL_PLAN_ID_BY_PLAN[plan]) {
      res.status(403).json({ error: "La suscripcion de PayPal no coincide con este usuario o plan, o aun no esta activa." });
      return;
    }

    await activatePremium({ uid: userId, email, plan, paypalSubscriptionId: subscriptionId });
    res.status(200).json({ captured: true });
  } catch (error) {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) {
      res.status(rateLimitStatus).json({ error: error instanceof Error ? error.message : "Demasiadas peticiones." });
      return;
    }
    res.status(500).json({ error: error instanceof Error ? error.message : "Error de PayPal." });
  }
}
