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
    customerId: typeof session.customer === "string" ? session.customer : null,
    subscriptionId: typeof session.subscription === "string" ? session.subscription : null,
  };
}

function getInvoiceUser(event: any) {
  const invoice = event.data?.object || {};
  const metadata = invoice.subscription_details?.metadata || invoice.metadata || {};
  return {
    uid: metadata.user_id || null,
    email: invoice.customer_email || metadata.email || null,
    customerId: typeof invoice.customer === "string" ? invoice.customer : null,
    subscriptionId: typeof invoice.subscription === "string" ? invoice.subscription : null,
  };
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

async function activatePremium(details: { uid: string; customerId: string | null; subscriptionId: string | null }) {
  const admin = createClient(
    process.env.SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  );

  const update: Record<string, string> = {
    plan: "premium",
    subscription_status: "active",
  };
  if (details.customerId) update.stripe_customer_id = details.customerId;
  if (details.subscriptionId) update.stripe_subscription_id = details.subscriptionId;

  const { error } = await admin
    .from("profiles")
    .update(update)
    .eq("id", details.uid);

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
    if (!["checkout.session.completed", "invoice.paid", "invoice.payment_succeeded"].includes(event.type)) {
      res.status(200).json({ received: true, ignored: event.type });
      return;
    }

    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const details = event.type === "checkout.session.completed" ? getSessionUser(event) : getInvoiceUser(event);
    const uid = details.uid || await findUserIdByEmail(admin, details.email);

    if (!uid) {
      res.status(200).json({ received: true, matched: false });
      return;
    }

    await activatePremium({
      uid,
      customerId: details.customerId,
      subscriptionId: details.subscriptionId,
    });

    res.status(200).json({ received: true, activated: uid });
  } catch (error) {
    res.status(500).send(error instanceof Error ? error.message : "Error del webhook.");
  }
}
