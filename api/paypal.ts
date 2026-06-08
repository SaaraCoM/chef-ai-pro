import { createClient } from "@supabase/supabase-js";

export type PayPalPlan = "monthly" | "yearly";

export const PAYPAL_AMOUNT_BY_PLAN: Record<PayPalPlan, string> = {
  monthly: process.env.PAYPAL_MONTHLY_AMOUNT || "1.00",
  yearly: process.env.PAYPAL_YEARLY_AMOUNT || "10.00",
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

export function calculatePremiumExpiry(plan: PayPalPlan): string {
  const expiresAt = new Date();
  if (plan === "yearly") {
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  } else {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  }
  return expiresAt.toISOString();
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
  plan: PayPalPlan;
  paypalOrderId: string;
}) {
  const admin = createClient(
    process.env.SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  );

  const { data, error } = await admin
    .from("profiles")
    .update({
      plan: "premium",
      subscription_status: "active",
      premium_expires_at: calculatePremiumExpiry(details.plan),
    })
    .eq("id", details.uid)
    .select("id, plan, subscription_status, premium_expires_at")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data || data.plan !== "premium" || data.subscription_status !== "active") {
    throw new Error("No se pudo confirmar la activacion Premium en Supabase.");
  }
}

export default function handler(_req: any, res: any) {
  res.status(404).json({ error: "Not found" });
}
