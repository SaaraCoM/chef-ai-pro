import { supabase } from "@/integrations/supabase/client";
import type { UserProfile, UserPlan, SubscriptionStatus } from "@/models/appUser";

type ProfileRow = {
  id: string;
  email: string | null;
  display_name: string | null;
  plan: string;
  is_creator: boolean;
  subscription_status: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
};

function rowToProfile(r: ProfileRow): UserProfile {
  return {
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    plan: (r.plan as UserPlan) ?? "free",
    isCreator: !!r.is_creator,
    subscriptionStatus: (r.subscription_status as SubscriptionStatus) ?? "none",
    stripeCustomerId: r.stripe_customer_id,
    stripeSubscriptionId: r.stripe_subscription_id,
  };
}

export const profileService = {
  async get(uid: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, display_name, plan, is_creator, subscription_status, stripe_customer_id, stripe_subscription_id")
      .eq("id", uid)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToProfile(data as ProfileRow) : null;
  },

  async updateDisplayName(uid: string, displayName: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", uid)
      .select("id, email, display_name, plan, is_creator, subscription_status, stripe_customer_id, stripe_subscription_id")
      .maybeSingle();
    if (error) throw error;
    return data ? rowToProfile(data as ProfileRow) : null;
  },

  /** Free internal activation used by coupon CHEFFGRATIS. */
  async activatePremiumFree(uid: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .update({ plan: "premium", subscription_status: "active" })
      .eq("id", uid)
      .select("id, email, display_name, plan, is_creator, subscription_status, stripe_customer_id, stripe_subscription_id")
      .maybeSingle();
    if (error) throw error;
    return data ? rowToProfile(data as ProfileRow) : null;
  },
};