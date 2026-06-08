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

  // Intentar vía RPC (usa set_config para bypass del trigger)
  const { error } = await admin.rpc("activate_subscription_premium", {
    _uid: details.uid,
    _email: details.email,
    _display_name: details.email ? details.email.split("@")[0] : null,
    _provider: "stripe",
    _customer_id: details.customerId,
    _subscription_id: details.subscriptionId,
    _premium_expires_at: details.premiumExpiresAt,
  });

  if (error) {
    console.warn("verify-checkout: RPC error, intentando UPDATE directo:", error.message);
  }

  // Verificar que el perfil se actualizó correctamente
  const { data: profile } = await admin
    .from("profiles")
    .select("plan, subscription_status")
    .eq("id", details.uid)
    .maybeSingle();

  if (profile?.plan === "premium" && profile?.subscription_status === "active") {
    return; // OK
  }

  // Fallback: UPDATE directo con service_role (bypasa RLS)
  console.warn("verify-checkout: RPC no actualizó el perfil, usando UPDATE directo");
  const { error: updateError } = await admin
    .from("profiles")
    .update({
      plan: "premium",
      subscription_status: "active",
      premium_expires_at: details.premiumExpiresAt,
      stripe_customer_id: details.customerId,
      stripe_subscription_id: details.subscriptionId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", details.uid);

  if (updateError) {
    throw new Error(`No se pudo activar Premium: ${updateError.message}`);
  }

  // Verificar de nuevo
  const { data: check } = await admin
    .from("profiles")
    .select("plan")
    .eq("id", details.uid)
    .maybeSingle();

  if (check?.plan !== "premium") {
    throw new Error("El perfil no se pudo actualizar a Premium. Un trigger de base de datos esta bloqueando el cambio. Ejecuta la migracion 20260608191000_definitive_premium_fix.sql en el SQL Editor de Supabase.");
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
