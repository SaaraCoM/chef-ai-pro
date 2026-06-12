import { corsHeaders } from "../_shared/cors.ts";
import { rateLimitResponse } from "../_shared/rateLimit.ts";
import { sanitizeCoupon } from "../_shared/inputSanitizer.ts";
import { RequestBodyError, readJsonObjectBody } from "../_shared/requestBody.ts";

function getSupabaseAuthKey(): string {
  return Deno.env.get("SUPABASE_ANON_KEY")
    ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
    ?? "";
}

/**
 * Validates a coupon code against a server-side allowlist (COUPON_CODES env,
 * comma-separated) and, on success, activates Premium for the calling user.
 * The coupon list is NEVER shipped to the browser.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      getSupabaseAuthKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: u, error: ue } = await sb.auth.getUser();
    if (ue || !u?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await readJsonObjectBody(req);
    const code = sanitizeCoupon(body?.code);
    if (!code || code.length > 64) {
      return new Response(JSON.stringify({ error: "Código inválido" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const allowed = (Deno.env.get("COUPON_CODES") ?? "")
      .split(",")
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    if (!allowed.includes(code)) {
      return new Response(JSON.stringify({ error: "Cupón no válido" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const limited = await rateLimitResponse(admin, u.user.id, "edge:apply-coupon", corsHeaders);
    if (limited) return limited;

    const { error: rpcErr } = await admin.rpc("activate_subscription_premium", {
      _uid: u.user.id,
      _email: u.user.email ?? null,
      _display_name: u.user.email ? u.user.email.split("@")[0] : null,
      _provider: "coupon",
      _customer_id: null,
      _subscription_id: null,
      _premium_expires_at: null,
    });
    if (rpcErr) {
      console.warn("apply-coupon rpc error, intentando UPDATE directo", rpcErr);
    }

    let { data: profile, error: updateErr } = await admin
      .from("profiles")
      .select("id, plan, subscription_status, premium_expires_at")
      .eq("id", u.user.id)
      .maybeSingle();

    if (profile?.plan !== "premium" || profile?.subscription_status !== "active") {
      const directUpdate = await admin
        .from("profiles")
        .update({ plan: "premium", subscription_status: "active", premium_expires_at: null })
        .eq("id", u.user.id)
        .select("id, plan, subscription_status, premium_expires_at")
        .maybeSingle();

      profile = directUpdate.data;
      updateErr = directUpdate.error;
    }

    if (updateErr || !profile || profile.plan !== "premium" || profile.subscription_status !== "active") {
      console.error("apply-coupon update error", updateErr ?? rpcErr);
      return new Response(JSON.stringify({ error: "No se pudo activar Premium" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    if (e instanceof RequestBodyError) {
      return new Response(JSON.stringify({ error: e.message, details: e.details }), {
        status: e.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    console.error("apply-coupon error", e);
    return new Response(JSON.stringify({ error: "Error interno" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
