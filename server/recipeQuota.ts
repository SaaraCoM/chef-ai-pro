import { createClient } from "@supabase/supabase-js";
import { getSupabaseServiceRoleKey, getSupabaseUrl } from "./supabaseEnv.js";
// Node's deployed ESM graph contains emitted JavaScript, unlike Deno's sources.
import { recipeQuota } from "../supabase/functions/_shared/recipeQuota.js";
export { RecipeQuotaError } from "../supabase/functions/_shared/recipeQuota.js";

export async function applyRecipeQuota(userId: string, consume = false, amount = 1, fridge = false): Promise<void> {
  await recipeQuota(createClient(getSupabaseUrl(), getSupabaseServiceRoleKey()), userId, consume, amount, fridge);
}
