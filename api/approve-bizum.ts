import { createClient } from "@supabase/supabase-js";
import { guardCors } from "../server/cors.js";
import { SubscriptionActivator } from "../server/subscriptionActivation.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl, hasSupabaseAdminEnv } from "../server/supabaseEnv.js";
import { sanitizeUuid } from "../server/inputSanitizer.js";

function readBody(req: { body?: unknown }): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return typeof req.body === "object" && req.body !== null ? req.body as Record<string, unknown> : {};
}

function bearerToken(req: { headers?: Record<string, string | string[] | undefined> }): string {
  const value = req.headers?.authorization ?? req.headers?.Authorization;
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" && raw.startsWith("Bearer ") ? raw.slice("Bearer ".length) : "";
}

function nextMonth(): string {
  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + 1);
  return expiresAt.toISOString();
}

export default async function handler(req: any, res: any) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    if (!hasSupabaseAdminEnv() || !getSupabasePublicKey()) {
      res.status(500).json({ error: "Faltan variables de entorno de Supabase." });
      return;
    }

    const token = bearerToken(req);
    if (!token) {
      res.status(401).json({ error: "Sesion no encontrada." });
      return;
    }

    const body = readBody(req);
    const requestId = sanitizeUuid(body.requestId);
    if (!requestId) {
      res.status(400).json({ error: "Falta requestId." });
      return;
    }

    const userClient = createClient(getSupabaseUrl(), getSupabasePublicKey(), {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) {
      res.status(401).json({ error: "Sesion invalida." });
      return;
    }

    const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
    const { data: reviewer } = await admin
      .from("profiles")
      .select("is_creator")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (reviewer?.is_creator !== true) {
      res.status(403).json({ error: "No tienes permisos para aprobar Bizum." });
      return;
    }

    const { data: request, error: requestError } = await admin
      .from("bizum_requests")
      .select("id, user_id, user_email, status")
      .eq("id", requestId)
      .maybeSingle();

    if (requestError || !request) {
      res.status(404).json({ error: "Solicitud Bizum no encontrada." });
      return;
    }

    if (request.status === "approved") {
      res.status(200).json({ approved: true, alreadyApproved: true });
      return;
    }

    const activator = new SubscriptionActivator("approve-bizum");
    await activator.activatePremium({
      uid: request.user_id,
      email: request.user_email,
      provider: "manual",
      customerId: null,
      subscriptionId: null,
      premiumExpiresAt: nextMonth(),
    });

    const { error: updateError } = await admin
      .from("bizum_requests")
      .update({ status: "approved", reviewed_at: new Date().toISOString() })
      .eq("id", requestId);

    if (updateError) throw updateError;
    res.status(200).json({ approved: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "No se pudo aprobar el Bizum." });
  }
}
