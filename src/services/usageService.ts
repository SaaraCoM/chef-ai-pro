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

  async incrementRecipes(uid: string): Promise<UsageToday> {
    const current = await this.getToday(uid);
    const next = current.recipesGeneratedToday + 1;
    const { error } = await supabase
      .from("usage_limits")
      .upsert(
        {
          user_id: uid,
          date: current.date,
          recipes_generated_today: next,
          fridge_feature_used: current.fridgeFeatureUsed,
        },
        { onConflict: "user_id,date" }
      );
    if (error) throw error;
    return { ...current, recipesGeneratedToday: next };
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