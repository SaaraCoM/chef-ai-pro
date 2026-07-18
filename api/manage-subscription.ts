import { createClient } from "@supabase/supabase-js";
import { guardCors } from "../server/cors.js";
import { assertUserRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { getSupabasePublicKey, getSupabaseUrl } from "../server/supabaseEnv.js";

type Action = "status" | "cancel";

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

function getAuthHeader(req: any): string {
  const header = req.headers.authorization || req.headers.Authorization || "";
  return typeof header === "string" && header.startsWith("Bearer ") ? header : "";
}

async function requestStripeSubscription(subscriptionId: string, cancel: boolean) {
  const response = await fetch(
    `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
    cancel
      ? {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({ cancel_at_period_end: "true" }),
        }
      : { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } },
  );

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error?.message || "Stripe no pudo gestionar la suscripcion.");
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

    const authHeader = getAuthHeader(req);
    if (!authHeader) {
      res.status(401).json({ error: "Debes iniciar sesion para gestionar tu suscripcion." });
      return;
    }

    const action = readBody(req).action as Action;
    if (action !== "status" && action !== "cancel") {
      res.status(400).json({ error: "Accion no valida." });
      return;
    }

    const supabaseUrl = getSupabaseUrl();
    const publicKey = getSupabasePublicKey();
    if (!supabaseUrl || !publicKey) {
      res.status(500).json({ error: "Faltan las variables publicas de Supabase." });
      return;
    }

    const client = createClient(supabaseUrl, publicKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError || !authData.user) {
      res.status(401).json({ error: "La sesion no es valida o ha caducado." });
      return;
    }
    await assertUserRateLimit(authData.user.id, "api:manage-subscription");

    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("stripe_subscription_id")
      .eq("id", authData.user.id)
      .maybeSingle();
    if (profileError) throw profileError;

    const subscriptionId = profile?.stripe_subscription_id;
    if (!subscriptionId) {
      res.status(404).json({ error: "No hay una suscripcion de Stripe asociada a esta cuenta." });
      return;
    }

    const subscription = await requestStripeSubscription(subscriptionId, action === "cancel");
    res.status(200).json({
      cancelAtPeriodEnd: subscription.cancel_at_period_end === true,
      currentPeriodEnd: typeof subscription.current_period_end === "number"
        ? new Date(subscription.current_period_end * 1000).toISOString()
        : null,
      status: typeof subscription.status === "string" ? subscription.status : "unknown",
    });
  } catch (error) {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) {
      res.status(rateLimitStatus).json({ error: error instanceof Error ? error.message : "Demasiadas peticiones." });
      return;
    }
    res.status(500).json({ error: error instanceof Error ? error.message : "No se pudo gestionar la suscripcion." });
  }
}
