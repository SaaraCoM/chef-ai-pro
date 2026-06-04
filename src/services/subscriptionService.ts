import { supabase } from "@/integrations/supabase/client";

export const subscriptionService = {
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