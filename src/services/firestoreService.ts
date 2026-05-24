import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { Json } from "@/integrations/supabase/types";

function rowToRecipe(row: { id: string; data: unknown; created_at: string; updated_at: string }): Recipe {
  const r = (row.data ?? {}) as Recipe;
  return {
    ...r,
    id: row.id,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

export const firestoreService = {
  async saveRecipe(uid: string, recipe: Recipe): Promise<string> {
    const payload = {
      user_id: uid,
      title: recipe.title,
      data: recipe as unknown as Json,
    };
    if (recipe.id) {
      const { data, error } = await supabase
        .from("recipes")
        .update(payload)
        .eq("id", recipe.id)
        .eq("user_id", uid)
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    }
    const { data, error } = await supabase.from("recipes").insert(payload).select("id").single();
    if (error) throw error;
    return data.id;
  },

  async listRecipes(uid: string): Promise<Recipe[]> {
    const { data, error } = await supabase
      .from("recipes")
      .select("id, data, created_at, updated_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(rowToRecipe);
  },

  async getRecipe(uid: string, recipeId: string): Promise<Recipe | null> {
    const { data, error } = await supabase
      .from("recipes")
      .select("id, data, created_at, updated_at")
      .eq("id", recipeId)
      .eq("user_id", uid)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToRecipe(data) : null;
  },

  async deleteRecipe(uid: string, recipeId: string): Promise<void> {
    const { error } = await supabase.from("recipes").delete().eq("id", recipeId).eq("user_id", uid);
    if (error) throw error;
  },
};