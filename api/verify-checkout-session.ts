import { createClient } from "@supabase/supabase-js";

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

async function retrieveCheckoutSession(sessionId: string) {
  const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "No se pudo verificar el pago en Stripe.");
  }
  return data;
}

function isPaidSession(session: any): boolean {
  return session.payment_status === "paid" || session.status === "complete";
}

async function activatePremium(details: {
  uid: string;
  customerId: string | null;
  subscriptionId: string | null;
}) {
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
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    if (!process.env.STRIPE_SECRET_KEY || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      res.status(500).json({ error: "Faltan variables de entorno para verificar el pago." });
      return;
    }

    const body = readBody(req);
    const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
    const userId = typeof body.userId === "string" ? body.userId : "";

    if (!sessionId || !userId) {
      res.status(400).json({ error: "Falta sessionId o userId." });
      return;
    }

    const session = await retrieveCheckoutSession(sessionId);
    const sessionUserId = session.metadata?.user_id || session.client_reference_id || "";

    if (sessionUserId !== userId) {
      res.status(403).json({ error: "La sesion de pago no pertenece a este usuario." });
      return;
    }

    if (!isPaidSession(session)) {
      res.status(202).json({ verified: false, status: session.status, paymentStatus: session.payment_status });
      return;
    }

    await activatePremium({
      uid: userId,
      customerId: typeof session.customer === "string" ? session.customer : null,
      subscriptionId: typeof session.subscription === "string" ? session.subscription : null,
    });

    res.status(200).json({ verified: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "No se pudo verificar el pago." });
  }
}
