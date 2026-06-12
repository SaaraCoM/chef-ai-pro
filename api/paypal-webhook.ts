import { guardCors } from "../server/cors.js";
import {
  activatePremium,
  cancelPremiumByPayPalSubscription,
  findUserIdByPayPalSubscription,
  getPayPalAccessToken,
  getPayPalBaseUrl,
  getPayPalErrorMessage,
  planFromPayPalPlanId,
  readBody,
} from "./paypal.js";

async function verifyWebhook(req: any, event: Record<string, unknown>): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID || "";
  if (!webhookId) throw new Error("Falta PAYPAL_WEBHOOK_ID en Vercel.");

  const accessToken = await getPayPalAccessToken();
  const response = await fetch(`${getPayPalBaseUrl()}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      auth_algo: req.headers["paypal-auth-algo"],
      cert_url: req.headers["paypal-cert-url"],
      transmission_id: req.headers["paypal-transmission-id"],
      transmission_sig: req.headers["paypal-transmission-sig"],
      transmission_time: req.headers["paypal-transmission-time"],
      webhook_id: webhookId,
      webhook_event: event,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(getPayPalErrorMessage(data, "No se pudo verificar el webhook de PayPal."));
  }

  return data.verification_status === "SUCCESS";
}

function getSubscriptionId(event: any): string {
  const resource = event?.resource || {};
  return resource.id || resource.billing_agreement_id || resource.subscription_id || "";
}

async function fetchSubscription(subscriptionId: string) {
  const accessToken = await getPayPalAccessToken();
  const response = await fetch(`${getPayPalBaseUrl()}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(getPayPalErrorMessage(data, "No se pudo leer la suscripcion de PayPal."));
  return data;
}

export default async function handler(req: any, res: any) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    const event = readBody(req);
    const verified = await verifyWebhook(req, event);
    if (!verified) {
      res.status(400).json({ error: "Firma de PayPal invalida." });
      return;
    }

    const eventType = String(event.event_type || "");
    const subscriptionId = getSubscriptionId(event);

    if ([
      "BILLING.SUBSCRIPTION.CANCELLED",
      "BILLING.SUBSCRIPTION.EXPIRED",
      "BILLING.SUBSCRIPTION.SUSPENDED",
    ].includes(eventType)) {
      if (subscriptionId) await cancelPremiumByPayPalSubscription(subscriptionId);
      res.status(200).json({ received: true, canceled: subscriptionId || null });
      return;
    }

    if ([
      "BILLING.SUBSCRIPTION.ACTIVATED",
      "BILLING.SUBSCRIPTION.RE-ACTIVATED",
      "PAYMENT.SALE.COMPLETED",
      "PAYMENT.CAPTURE.COMPLETED",
    ].includes(eventType)) {
      if (!subscriptionId) {
        res.status(200).json({ received: true, matched: false });
        return;
      }

      const subscription = await fetchSubscription(subscriptionId);
      const plan = planFromPayPalPlanId(subscription.plan_id);
      const uid = subscription.custom_id || await findUserIdByPayPalSubscription(subscriptionId);

      if (!plan || !uid || subscription.status !== "ACTIVE") {
        res.status(200).json({ received: true, matched: false });
        return;
      }

      await activatePremium({
        uid,
        email: subscription.subscriber?.email_address ?? null,
        plan,
        paypalSubscriptionId: subscriptionId,
      });
      res.status(200).json({ received: true, activated: uid });
      return;
    }

    res.status(200).json({ received: true, ignored: eventType });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Error del webhook de PayPal." });
  }
}
