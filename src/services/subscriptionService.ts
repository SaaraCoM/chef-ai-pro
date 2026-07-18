import { supabase } from "@/integrations/supabase/client";

export interface SubscriptionManagementStatus {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  status: string;
}

async function manageStripeSubscription(action: "status" | "cancel"): Promise<SubscriptionManagementStatus> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error("Tu sesion ha caducado. Vuelve a iniciar sesion.");

  const response = await fetch("/api/manage-subscription", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || "No se pudo gestionar la suscripcion.");
  }

  return {
    cancelAtPeriodEnd: data?.cancelAtPeriodEnd === true,
    currentPeriodEnd: typeof data?.currentPeriodEnd === "string" ? data.currentPeriodEnd : null,
    status: typeof data?.status === "string" ? data.status : "unknown",
  };
}

export const subscriptionService = {
  getManagementStatus(): Promise<SubscriptionManagementStatus> {
    return manageStripeSubscription("status");
  },

  cancelAtPeriodEnd(): Promise<SubscriptionManagementStatus> {
    return manageStripeSubscription("cancel");
  },

  /**
   * Applies a coupon code. Validation happens server-side in the apply-coupon
   * edge function; the client never sees the list of valid codes.
   */
  async applyCoupon(code: string): Promise<void> {
    const trimmed = code.trim();
    if (!trimmed) throw new Error("Introduce un código.");
    const { data, error } = await supabase.functions.invoke("apply-coupon", {
      body: { code: trimmed },
    });
    if (error) {
      const msg = (data as { error?: string })?.error || error.message || "Cupón no válido";
      throw new Error(msg);
    }
    if (!data || (data as { ok?: boolean }).ok !== true) {
      throw new Error((data as { error?: string })?.error || "Cupón no válido");
    }
  },
};
