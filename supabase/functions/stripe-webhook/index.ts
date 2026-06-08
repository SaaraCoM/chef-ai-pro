import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import Stripe from "npm:stripe@16.12.0";

function calculatePremiumExpiry(plan: string | null): string {
  const expiresAt = new Date();
  if (plan === "yearly") {
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  } else {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  }
  return expiresAt.toISOString();
}

function getInvoicePeriodEnd(invoice: Stripe.Invoice): string | null {
  const line = invoice.lines?.data?.[0];
  const periodEnd = line?.period?.end;
  return typeof periodEnd === "number" ? new Date(periodEnd * 1000).toISOString() : null;
}

/**
 * Stripe webhook: receives checkout.session.completed / invoice.paid events
 * from the Payment Links and activates Premium for the user identified by
 * `client_reference_id` (set to the Supabase user.uid on the redirect URL).
 *
 * Required secrets:
 *  - STRIPE_SECRET_KEY        (sk_live_... or sk_test_...)
 *  - STRIPE_WEBHOOK_SECRET    (whsec_... from the webhook endpoint settings)
 *
 * Configure in Stripe Dashboard → Developers → Webhooks → Add endpoint:
 *  URL: https://<project-ref>.functions.supabase.co/stripe-webhook
 *  Events: checkout.session.completed, invoice.paid
 *
 * IMPORTANT: this function must be deployed with verify_jwt = false because
 * Stripe calls it without a Supabase JWT; signature verification replaces it.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }

  const secretKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secretKey || !webhookSecret) {
    console.error("stripe-webhook: missing STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET");
    return new Response("Server misconfigured", { status: 500 });
  }

  const stripe = new Stripe(secretKey, { apiVersion: "2024-06-20" });
  const sig = req.headers.get("stripe-signature");
  if (!sig) return new Response("Missing signature", { status: 400 });

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, sig, webhookSecret);
  } catch (err) {
    console.error("stripe-webhook: signature verification failed", err);
    return new Response("Bad signature", { status: 400 });
  }

  try {
    let uid: string | null = null;
    let email: string | null = null;
    let plan: string | null = null;
    let customerId: string | null = null;
    let subscriptionId: string | null = null;

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      uid = session.client_reference_id ?? null;
      email = session.customer_details?.email ?? session.customer_email ?? null;
      plan = session.metadata?.plan ?? null;
      customerId = typeof session.customer === "string" ? session.customer : null;
      subscriptionId = typeof session.subscription === "string" ? session.subscription : null;
    } else if (event.type === "invoice.paid") {
      const invoice = event.data.object as Stripe.Invoice;
      const metadata = invoice.subscription_details?.metadata ?? invoice.metadata ?? {};
      uid = metadata.user_id ?? null;
      email = invoice.customer_email ?? null;
      plan = metadata.plan ?? null;
      customerId = typeof invoice.customer === "string" ? invoice.customer : null;
      subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : null;
    } else if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const { createClient } = await import("npm:@supabase/supabase-js@2");
      const admin = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      );
      const { error } = await admin
        .from("profiles")
        .update({ plan: "free", subscription_status: "canceled", premium_expires_at: new Date().toISOString() })
        .eq("stripe_subscription_id", subscription.id);
      if (error) {
        console.error("stripe-webhook: subscription cancel update error", error);
        return new Response("DB error", { status: 500 });
      }
      return new Response(JSON.stringify({ received: true, canceled: subscription.id }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } else {
      return new Response(JSON.stringify({ received: true, ignored: event.type }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    if (!uid && email) {
      const { data: profile } = await admin
        .from("profiles")
        .select("id")
        .eq("email", email)
        .maybeSingle();
      uid = profile?.id ?? null;
    }

    if (!uid) {
      console.warn("stripe-webhook: no user found", event.type, email);
      return new Response(JSON.stringify({ received: true, matched: false }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const premiumExpiresAt = event.type === "invoice.paid"
      ? getInvoicePeriodEnd(event.data.object as Stripe.Invoice) ?? calculatePremiumExpiry(plan === "yearly" ? "yearly" : "monthly")
      : calculatePremiumExpiry(plan === "yearly" ? "yearly" : "monthly");

    const updatePayload: Record<string, string> = {
      plan: "premium",
      subscription_status: "active",
      premium_expires_at: premiumExpiresAt,
    };
    if (customerId) updatePayload.stripe_customer_id = customerId;
    if (subscriptionId) updatePayload.stripe_subscription_id = subscriptionId;

    const { data: profile, error } = await admin
      .from("profiles")
      .update(updatePayload)
      .eq("id", uid)
      .select("id, plan, subscription_status")
      .maybeSingle();
    if (error || !profile || profile.plan !== "premium" || profile.subscription_status !== "active") {
      console.error("stripe-webhook: profile update error", error);
      return new Response("DB error", { status: 500 });
    }

    return new Response(JSON.stringify({ received: true, activated: uid }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("stripe-webhook: handler error", e);
    return new Response("Handler error", { status: 500 });
  }
});
