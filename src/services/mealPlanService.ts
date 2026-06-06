import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type MealSlotKey = "breakfast" | "lunch" | "dinner" | "snack";

export interface MealSlotEntry {
  recipeId: string;
  title: string;
  source?: "manual" | "batch_cooking" | "imported" | "generated";
  batchId?: string;
  /** Optional second option for the same slot. */
  alt?: { recipeId: string; title: string; source?: MealSlotEntry["source"]; batchId?: string };
}

export type MealDay = Partial<Record<MealSlotKey, MealSlotEntry>>;

export interface MealPlanData {
  /** Map "YYYY-MM-DD" -> day slots */
  days: Record<string, MealDay>;
}

function isoMonday(date: Date): string {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

export const mealPlanService = {
  weekStart: (date = new Date()) => isoMonday(date),

  async getWeek(uid: string, weekStart: string): Promise<MealPlanData> {
    const { data, error } = await supabase
      .from("meal_plans")
      .select("data")
      .eq("user_id", uid)
      .eq("week_start", weekStart)
      .maybeSingle();
    if (error) throw error;
    return ((data?.data as unknown) as MealPlanData) ?? { days: {} };
  },

  async upsertWeek(uid: string, weekStart: string, plan: MealPlanData): Promise<void> {
    const { error } = await supabase
      .from("meal_plans")
      .upsert(
        { user_id: uid, week_start: weekStart, data: plan as unknown as Json },
        { onConflict: "user_id,week_start" }
      );
    if (error) throw error;
  },
};