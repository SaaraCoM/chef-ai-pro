import { guardCors } from "../server/cors.js";
import crypto from "node:crypto";
import { SubscriptionActivator } from "../server/subscriptionActivation.js";
import { hasSupabaseAdminEnv } from "../server/supabaseEnv.js";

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

export default async function handler(req: any, res: any) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).send("Metodo no permitido");
    return;
  }

  try {
    if (!process.env.STRIPE_WEBHOOK_SECRET || !hasSupabaseAdminEnv()) {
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
    const activator = new SubscriptionActivator("stripe-webhook");

    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data?.object || {};
      const subscriptionId = typeof subscription.id === "string" ? subscription.id : "";
      if (!subscriptionId) {
        res.status(200).json({ received: true, matched: false });
        return;
      }
      await activator.cancelPremium("stripe", subscriptionId);
      res.status(200).json({ received: true, canceled: subscriptionId });
      return;
    }

    if (!["checkout.session.completed", "invoice.paid", "invoice.payment_succeeded"].includes(event.type)) {
      res.status(200).json({ received: true, ignored: event.type });
      return;
    }

    const details = event.type === "checkout.session.completed" ? getSessionUser(event) : getInvoiceUser(event);
    const uid = details.uid || await activator.findUserIdByEmail(details.email);

    if (!uid) {
      res.status(200).json({ received: true, matched: false });
      return;
    }

    const premiumExpiresAt = details.premiumExpiresAt
      || await retrieveSubscriptionExpiresAt(details.subscriptionId)
      || calculateFallbackExpiry(details.plan === "yearly" ? "yearly" : "monthly");

    await activator.activatePremium({
      uid,
      email: details.email,
      provider: "stripe",
      customerId: details.customerId,
      subscriptionId: details.subscriptionId,
      premiumExpiresAt,
    });

    res.status(200).json({ received: true, activated: uid });
  } catch (error) {
    res.status(500).send(error instanceof Error ? error.message : "Error del webhook.");
  }
}
