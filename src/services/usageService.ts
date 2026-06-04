import { supabase } from "@/integrations/supabase/client";

export interface UsageToday {
  recipesGeneratedToday: number;
  fridgeFeatureUsed: boolean;
  date: string;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export const usageService = {
  async getToday(uid: string): Promise<UsageToday> {
    const date = todayISO();
    const { data, error } = await supabase
      .from("usage_limits")
      .select("recipes_generated_today, fridge_feature_used, date")
      .eq("user_id", uid)
      .eq("date", date)
      .maybeSingle();
    if (error) throw error;
    return {
      recipesGeneratedToday: data?.recipes_generated_today ?? 0,
      fridgeFeatureUsed: data?.fridge_feature_used ?? false,
      date,
    };
  },

  // Note: incrementRecipes and markFridgeUsed used to live here, but quota
  // writes are now enforced server-side (generate-recipe edge function) using
  // the service role. RLS no longer allows authenticated users to write
  // usage_limits directly.

  async hasEverUsedFridge(uid: string): Promise<boolean> {
    const { data, error } = await supabase
      .from("usage_limits")
      .select("id")
      .eq("user_id", uid)
      .eq("fridge_feature_used", true)
      .limit(1);
    if (error) throw error;
    return (data?.length ?? 0) > 0;
  },

  async countSavedRecipes(uid: string): Promise<number> {
    const { count, error } = await supabase
      .from("recipes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", uid);
    if (error) throw error;
    return count ?? 0;
  },
};