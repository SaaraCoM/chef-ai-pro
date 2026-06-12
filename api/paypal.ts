import { guardCors } from "../server/cors.js";
import { SubscriptionActivator } from "../server/subscriptionActivation.js";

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
  const activator = new SubscriptionActivator("paypal");
  await activator.activatePremium({
    uid: details.uid,
    email: details.email,
    provider: "paypal",
    customerId: null,
    subscriptionId: details.paypalSubscriptionId,
    premiumExpiresAt: calculatePremiumExpiry(details.plan),
  });
}

export async function cancelPremiumByPayPalSubscription(paypalSubscriptionId: string) {
  const activator = new SubscriptionActivator("paypal");
  await activator.cancelPremium("paypal", paypalSubscriptionId);
}

export async function findUserIdByPayPalSubscription(paypalSubscriptionId: string): Promise<string | null> {
  const activator = new SubscriptionActivator("paypal");
  return activator.findUserIdByPayPalSubscription(paypalSubscriptionId);
}

export default function handler(_req: any, res: any) {
  if (!guardCors(_req, res)) return;
  res.status(404).json({ error: "Not found" });
}
