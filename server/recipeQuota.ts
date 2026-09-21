import { createClient } from "@supabase/supabase-js";
import { getSupabaseServiceRoleKey, getSupabaseUrl } from "./supabaseEnv.js";
import { recipeQuota } from "../supabase/functions/_shared/recipeQuota.ts";
export { RecipeQuotaError } from "../supabase/functions/_shared/recipeQuota.ts";

export async function applyRecipeQuota(userId: string, consume = false, amount = 1, fridge = false): Promise<void> {
  await recipeQuota(createClient(getSupabaseUrl(), getSupabaseServiceRoleKey()), userId, consume, amount, fridge);
}
