import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServiceRoleKey, getSupabaseUrl } from "./supabaseEnv.js";
import { hasPremiumEntitlement } from "./entitlements.js";

type Provider = "stripe" | "paypal" | "manual" | "coupon";

export interface PremiumActivationDetails {
  uid: string;
  email: string | null;
  provider: Provider;
  customerId: string | null;
  subscriptionId: string | null;
  premiumExpiresAt: string | null;
}

interface ProfileCheck {
  plan: string | null;
  is_creator?: boolean | null;
  subscription_status: string | null;
  premium_expires_at?: string | null;
}

export class SubscriptionActivator {
  constructor(private readonly logPrefix: string) {}

  getAdminClient() {
    const supabaseUrl = getSupabaseUrl();
    const serviceRoleKey = getSupabaseServiceRoleKey();

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Faltan SUPABASE_URL/VITE_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.");
    }
    this.validateServiceKey(serviceRoleKey);

    return createClient(supabaseUrl, serviceRoleKey);
  }

  async findUserIdByEmail(email: string | null): Promise<string | null> {
    if (!email) return null;
    const admin = this.getAdminClient();
    const { data } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    return data?.id ?? null;
  }

  async findUserIdByPayPalSubscription(paypalSubscriptionId: string): Promise<string | null> {
    if (!paypalSubscriptionId) return null;
    const admin = this.getAdminClient();
    const { data } = await admin
      .from("profiles")
      .select("id")
      .eq("paypal_subscription_id", paypalSubscriptionId)
      .maybeSingle();

    return data?.id ?? null;
  }

  async activatePremium(details: PremiumActivationDetails): Promise<void> {
    const admin = this.getAdminClient();
    const displayName = details.email ? details.email.split("@")[0] : null;

    const { error } = await admin.rpc("activate_subscription_premium", {
      _uid: details.uid,
      _email: details.email,
      _display_name: displayName,
      _provider: details.provider,
      _customer_id: details.customerId,
      _subscription_id: details.subscriptionId,
      _premium_expires_at: details.premiumExpiresAt,
    });

    if (error) {
      console.warn(`${this.logPrefix}: RPC error, intentando UPDATE directo:`, error.message);
    }

    if (await this.isPremiumActive(admin, details.uid)) {
      return;
    }

    await this.updateProfileDirectly(admin, details);

    if (!(await this.isPremiumActive(admin, details.uid))) {
      throw new Error("El pago se ha aceptado, pero la base de datos no ha activado Premium. Revisa que la migracion definitiva de Premium este aplicada en Supabase.");
    }
  }

  async cancelPremium(provider: "stripe" | "paypal", subscriptionId: string): Promise<void> {
    const admin = this.getAdminClient();
    const { error } = await admin.rpc("cancel_subscription_premium", {
      _provider: provider,
      _subscription_id: subscriptionId,
    });

    if (!error) return;

    console.warn(`${this.logPrefix}: RPC cancel error, intentando UPDATE directo:`, error.message);
    const column = provider === "stripe" ? "stripe_subscription_id" : "paypal_subscription_id";
    const { error: updateError } = await admin
      .from("profiles")
      .update({
        plan: "free",
        subscription_status: "canceled",
        premium_expires_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq(column, subscriptionId);

    if (updateError) {
      throw new Error(`No se pudo cancelar Premium: ${updateError.message}`);
    }
  }

  private validateServiceKey(serviceRoleKey: string): void {
    if (serviceRoleKey.startsWith("sb_publishable_")) {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY contiene una clave publishable/anon. Debe ser una clave service_role o secret.");
    }

    const role = this.getJwtRole(serviceRoleKey);
    if (role && role !== "service_role") {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY no es una clave service_role valida. Revisa las variables de entorno de Vercel.");
    }
  }

  private getJwtRole(token: string): string {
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

  private async isPremiumActive(admin: SupabaseClient, uid: string): Promise<boolean> {
    const { data } = await admin
      .from("profiles")
      .select("plan, is_creator, subscription_status, premium_expires_at")
      .eq("id", uid)
      .maybeSingle();

    const profile = data as ProfileCheck | null;
    return hasPremiumEntitlement(profile);
  }

  private async updateProfileDirectly(admin: SupabaseClient, details: PremiumActivationDetails): Promise<void> {
    console.warn(`${this.logPrefix}: RPC no activo el perfil, usando UPDATE directo`);
    const { error } = await admin
      .from("profiles")
      .update({
        plan: "premium",
        subscription_status: "active",
        premium_expires_at: details.premiumExpiresAt,
        stripe_customer_id: details.provider === "stripe" ? details.customerId : undefined,
        stripe_subscription_id: details.provider === "stripe" ? details.subscriptionId : undefined,
        paypal_subscription_id: details.provider === "paypal" ? details.subscriptionId : undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("id", details.uid);

    if (error) {
      throw new Error(`No se pudo activar Premium: ${error.message}`);
    }
  }
}
