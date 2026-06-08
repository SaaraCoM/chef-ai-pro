import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const config = {
  api: {
    bodyParser: false,
  },
};

function readRawBody(req: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function parseStripeSignature(signature: string): { timestamp: string; signatures: string[] } {
  const parts = signature.split(",");
  let timestamp = "";
  const signatures: string[] = [];

  for (const part of parts) {
    const [key, value] = part.split("=");
    if (key === "t") timestamp = value;
    if (key === "v1" && value) signatures.push(value);
  }

  return { timestamp, signatures };
}

function verifyStripeSignature(rawBody: Buffer, signature: string, webhookSecret: string): boolean {
  const { timestamp, signatures } = parseStripeSignature(signature);
  if (!timestamp || signatures.length === 0) return false;

  const signedPayload = `${timestamp}.${rawBody.toString("utf8")}`;
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");
  const expectedBuffer = Buffer.from(expected);

  for (const received of signatures) {
    const receivedBuffer = Buffer.from(received);
    if (receivedBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(receivedBuffer, expectedBuffer)) {
      return true;
    }
  }

  return false;
}

function getSessionUser(event: any) {
  const session = event.data?.object || {};
  return {
    uid: session.metadata?.user_id || session.client_reference_id || null,
    email: session.customer_details?.email || session.customer_email || session.metadata?.email || null,
    plan: session.metadata?.plan || null,
    customerId: typeof session.customer === "string" ? session.customer : null,
    subscriptionId: typeof session.subscription === "string" ? session.subscription : null,
    premiumExpiresAt: null,
  };
}

function getInvoiceUser(event: any) {
  const invoice = event.data?.object || {};
  const metadata = invoice.subscription_details?.metadata || invoice.metadata || {};
  const periodEnd = invoice.lines?.data?.[0]?.period?.end;
  return {
    uid: metadata.user_id || null,
    email: invoice.customer_email || metadata.email || null,
    plan: metadata.plan || null,
    customerId: typeof invoice.customer === "string" ? invoice.customer : null,
    subscriptionId: typeof invoice.subscription === "string" ? invoice.subscription : null,
    premiumExpiresAt: typeof periodEnd === "number" ? new Date(periodEnd * 1000).toISOString() : null,
  };
}

async function retrieveSubscriptionExpiresAt(subscriptionId: string | null): Promise<string | null> {
  if (!subscriptionId || !process.env.STRIPE_SECRET_KEY) return null;
  const response = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
    },
  });
  if (!response.ok) return null;

  const subscription = await response.json();
  return typeof subscription.current_period_end === "number"
    ? new Date(subscription.current_period_end * 1000).toISOString()
    : null;
}

function calculateFallbackExpiry(plan: string | null): string {
  const expiresAt = new Date();
  if (plan === "yearly") {
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  } else {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  }
  return expiresAt.toISOString();
}

function getJwtRole(token: string): string {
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

async function findUserIdByEmail(admin: any, email: string | null): Promise<string | null> {
  if (!email) return null;
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  return data?.id ?? null;
}

async function activatePremium(details: { uid: string; email: string | null; customerId: string | null; subscriptionId: string | null; premiumExpiresAt: string }) {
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
    _provider: "stripe",
    _customer_id: details.customerId,
    _subscription_id: details.subscriptionId,
    _premium_expires_at: details.premiumExpiresAt,
  });

  if (error) throw new Error(error.message);
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.status(405).send("Metodo no permitido");
    return;
  }

  try {
    if (!process.env.STRIPE_WEBHOOK_SECRET || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      res.status(500).send("Faltan variables de entorno del webhook.");
      return;
    }

    const rawBody = await readRawBody(req);
    const signature = req.headers["stripe-signature"];
    if (!signature || !verifyStripeSignature(rawBody, String(signature), process.env.STRIPE_WEBHOOK_SECRET)) {
      res.status(400).send("Firma de Stripe invalida.");
      return;
    }

    const event = JSON.parse(rawBody.toString("utf8"));
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data?.object || {};
      const subscriptionId = typeof subscription.id === "string" ? subscription.id : "";
      if (!subscriptionId) {
        res.status(200).json({ received: true, matched: false });
        return;
      }
      const { error } = await admin.rpc("cancel_subscription_premium", {
        _provider: "stripe",
        _subscription_id: subscriptionId,
      });
      if (error) throw new Error(error.message);
      res.status(200).json({ received: true, canceled: subscriptionId });
      return;
    }

    if (!["checkout.session.completed", "invoice.paid", "invoice.payment_succeeded"].includes(event.type)) {
      res.status(200).json({ received: true, ignored: event.type });
      return;
    }

    const details = event.type === "checkout.session.completed" ? getSessionUser(event) : getInvoiceUser(event);
    const uid = details.uid || await findUserIdByEmail(admin, details.email);

    if (!uid) {
      res.status(200).json({ received: true, matched: false });
      return;
    }

    const premiumExpiresAt = details.premiumExpiresAt
      || await retrieveSubscriptionExpiresAt(details.subscriptionId)
      || calculateFallbackExpiry(details.plan === "yearly" ? "yearly" : "monthly");

    await activatePremium({
      uid,
      email: details.email,
      customerId: details.customerId,
      subscriptionId: details.subscriptionId,
      premiumExpiresAt,
    });

    res.status(200).json({ received: true, activated: uid });
  } catch (error) {
    res.status(500).send(error instanceof Error ? error.message : "Error del webhook.");
  }
}
