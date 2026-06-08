import { createClient } from "@supabase/supabase-js";

export type PayPalPlan = "monthly" | "yearly";

export const PAYPAL_PLAN_ID_BY_PLAN: Record<PayPalPlan, string | undefined> = {
  monthly: process.env.PAYPAL_MONTHLY_PLAN_ID,
  yearly: process.env.PAYPAL_YEARLY_PLAN_ID,
};

export function getBaseUrl(req: any): string {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (host) return `${proto}://${host}`;
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  return "";
}

export function readBody(req: any): Record<string, unknown> {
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

export function normalizePlan(plan: unknown): PayPalPlan | null {
  if (plan === "monthly" || plan === "yearly") return plan;
  return null;
}

export function planFromPayPalPlanId(planId: string | null | undefined): PayPalPlan | null {
  if (planId && planId === process.env.PAYPAL_MONTHLY_PLAN_ID) return "monthly";
  if (planId && planId === process.env.PAYPAL_YEARLY_PLAN_ID) return "yearly";
  return null;
}

export function calculatePremiumExpiry(plan: PayPalPlan): string {
  const expiresAt = new Date();
  if (plan === "yearly") {
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  } else {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  }
  return expiresAt.toISOString();
}

export function getJwtRole(token: string): string {
  try {
    const [, payload] = token.split(".");
    if (!payload) return "";
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(Buffer.from(normalized, "base64").toString("utf8"));
    return typeof decoded.role === "string" ? decoded.role : "";
  } catch {
    return "";
  }
}

export function getPayPalErrorMessage(data: any, fallback: string): string {
  if (typeof data?.message === "string") return data.message;
  if (typeof data?.error_description === "string") return data.error_description;
  if (Array.isArray(data?.details) && typeof data.details[0]?.description === "string") {
    return data.details[0].description;
  }
  return fallback;
}

export function getPayPalBaseUrl(): string {
  const configured = process.env.PAYPAL_BASE_URL;
  if (configured) return configured.replace(/\/$/, "");
  return process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

export async function getPayPalAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID || "";
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET || "";
  if (!clientId || !clientSecret) {
    throw new Error("Faltan PAYPAL_CLIENT_ID o PAYPAL_CLIENT_SECRET.");
  }

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.access_token !== "string") {
    throw new Error(data?.error_description || "No se pudo autenticar con PayPal.");
  }

  return data.access_token;
}

export async function activatePremium(details: {
  uid: string;
  email: string | null;
  plan: PayPalPlan;
  paypalSubscriptionId: string;
}) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (getJwtRole(serviceRoleKey) !== "service_role") {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY no es una clave service_role valida. Revisa las variables de entorno de Vercel.");
  }

  const admin = createClient(
    process.env.SUPABASE_URL || "",
    serviceRoleKey,
  );

  const { error } = await admin.rpc("activate_subscription_premium", {
    _uid: details.uid,
    _email: details.email,
    _display_name: details.email ? details.email.split("@")[0] : null,
    _provider: "paypal",
    _customer_id: null,
    _subscription_id: details.paypalSubscriptionId,
    _premium_expires_at: calculatePremiumExpiry(details.plan),
  });

  if (error) throw new Error(error.message);
}

export async function cancelPremiumByPayPalSubscription(paypalSubscriptionId: string) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (getJwtRole(serviceRoleKey) !== "service_role") {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY no es una clave service_role valida.");
  }

  const admin = createClient(process.env.SUPABASE_URL || "", serviceRoleKey);
  const { error } = await admin.rpc("cancel_subscription_premium", {
    _provider: "paypal",
    _subscription_id: paypalSubscriptionId,
  });

  if (error) throw new Error(error.message);
}

export async function findUserIdByPayPalSubscription(paypalSubscriptionId: string): Promise<string | null> {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (getJwtRole(serviceRoleKey) !== "service_role") return null;

  const admin = createClient(process.env.SUPABASE_URL || "", serviceRoleKey);
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("paypal_subscription_id", paypalSubscriptionId)
    .maybeSingle();

  return data?.id ?? null;
}

export default function handler(_req: any, res: any) {
  res.status(404).json({ error: "Not found" });
}
