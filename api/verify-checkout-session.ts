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

async function retrieveSubscriptionExpiresAt(subscriptionId: string | null): Promise<string | null> {
  if (!subscriptionId) return null;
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

function isPaidSession(session: any): boolean {
  return session.payment_status === "paid" || session.payment_status === "no_payment_required";
}

function calculateFallbackExpiry(plan: string): string {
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

async function activatePremium(details: {
  uid: string;
  email: string | null;
  customerId: string | null;
  subscriptionId: string | null;
  premiumExpiresAt: string;
}) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (getJwtRole(serviceRoleKey) !== "service_role") {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY no es una clave service_role valida. Revisa las variables de entorno de Vercel.");
  }

  const admin = createClient(
    process.env.SUPABASE_URL || "",
    serviceRoleKey,
  );

  const update: Record<string, string> = {
    plan: "premium",
    subscription_status: "active",
    premium_expires_at: details.premiumExpiresAt,
  };
  if (details.customerId) update.stripe_customer_id = details.customerId;
  if (details.subscriptionId) update.stripe_subscription_id = details.subscriptionId;

  const { data, error } = await admin
    .from("profiles")
    .update(update)
    .eq("id", details.uid)
    .select("id, plan, subscription_status, premium_expires_at")
    .maybeSingle();

  if (!error && data?.plan === "premium" && data?.subscription_status === "active") return;
  if (!error && !data) {
    const { data: upserted, error: upsertError } = await admin
      .from("profiles")
      .upsert({
        id: details.uid,
        email: details.email,
        display_name: details.email ? String(details.email).split("@")[0] : null,
        ...update,
      }, { onConflict: "id" })
      .select("id, plan, subscription_status, premium_expires_at")
      .maybeSingle();

    if (!upsertError && upserted?.plan === "premium" && upserted?.subscription_status === "active") return;
    if (upsertError) throw new Error(upsertError.message);
    throw new Error("No existe el perfil del usuario en Supabase o la politica impide actualizarlo.");
  }
  if (!error) {
    throw new Error("Supabase actualizo el perfil, pero un trigger o policy revirtio la activacion Premium. Aplica la migracion fix_premium_activation.");
  }
  if (!String(error.message).includes("premium_expires_at")) {
    throw new Error(error.message);
  }

  const { premium_expires_at, ...legacyUpdate } = update;
  const { data: legacyData, error: legacyError } = await admin
    .from("profiles")
    .update(legacyUpdate)
    .eq("id", details.uid)
    .select("id, plan, subscription_status")
    .maybeSingle();

  if (legacyError) throw new Error(legacyError.message);
  if (legacyData?.plan !== "premium" || legacyData?.subscription_status !== "active") {
    throw new Error("No se pudo confirmar la activacion Premium en Supabase.");
  }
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

    const plan = session.metadata?.plan === "yearly" ? "yearly" : "monthly";
    const subscriptionId = typeof session.subscription === "string" ? session.subscription : null;
    const premiumExpiresAt = await retrieveSubscriptionExpiresAt(subscriptionId) || calculateFallbackExpiry(plan);

    await activatePremium({
      uid: userId,
      email: typeof session.customer_details?.email === "string"
        ? session.customer_details.email
        : typeof session.customer_email === "string"
          ? session.customer_email
          : null,
      customerId: typeof session.customer === "string" ? session.customer : null,
      subscriptionId,
      premiumExpiresAt,
    });

    res.status(200).json({ verified: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "No se pudo verificar el pago." });
  }
}
