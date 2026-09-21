import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { Json } from "@/integrations/supabase/types";

class RecipePersistenceSanitizer {
  sanitize(recipe: Recipe): Recipe {
    return {
      ...recipe,
      imageUrl: this.persistableImageUrl(recipe.imageUrl),
      coverImageUrl: this.persistableImageUrl(recipe.coverImageUrl),
      steps: recipe.steps.map((step) => ({
        ...step,
        imageUrl: this.persistableImageUrl(step.imageUrl),
      })),
    };
  }

  private persistableImageUrl(value: string | undefined): string | undefined {
    if (!value) return undefined;
    const clean = value.trim();
    if (!clean) return undefined;
    if (clean.startsWith("data:")) return undefined;
    return clean;
  }
}

class RecipePersistenceError extends Error {
  constructor(error: unknown) {
    super(RecipePersistenceError.messageFor(error));
    this.name = "RecipePersistenceError";
  }

  private static messageFor(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);
    const normalized = message.toLowerCase();

    if (normalized.includes("payload") || normalized.includes("too large") || normalized.includes("413")) {
      return "La receta era demasiado grande para guardarse. Se han omitido imagenes pesadas y puedes intentarlo de nuevo.";
    }

    if (normalized.includes("row-level security") || normalized.includes("permission denied")) {
      return "No tienes permisos para guardar esta receta. Cierra sesion y vuelve a entrar.";
    }

    if (normalized.includes("jwt") || normalized.includes("auth")) {
      return "Tu sesion ha caducado. Vuelve a iniciar sesion para guardar recetas.";
    }

    return message || "No se pudo guardar la receta.";
  }
}

const persistenceSanitizer = new RecipePersistenceSanitizer();

function isUuid(value: string | undefined): value is string {
  return !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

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
    const safeRecipe = persistenceSanitizer.sanitize(recipe);
    const databaseId = isUuid(recipe.id) ? recipe.id : undefined;
    const payload = {
      ...(databaseId ? { id: databaseId } : {}),
      user_id: uid,
      title: safeRecipe.title,
      data: safeRecipe as unknown as Json,
    };
    if (databaseId) {
      const { data, error } = await supabase
        .from("recipes")
        .upsert(payload, { onConflict: "id" })
        .select("id")
        .single();
      if (error) throw new RecipePersistenceError(error);
      return data.id;
    }
    const { data, error } = await supabase.from("recipes").insert(payload).select("id").single();
    if (error) throw new RecipePersistenceError(error);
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

  async findRecipeBySourceUrl(uid: string, canonicalUrl: string): Promise<Recipe | null> {
    const { data, error } = await supabase
      .from("recipes")
      .select("id, data, created_at, updated_at")
      .eq("user_id", uid)
      .contains("data", { importMetadata: { canonicalUrl } })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToRecipe(data) : null;
  },

  async deleteRecipe(uid: string, recipeId: string): Promise<void> {
    const { error } = await supabase.from("recipes").delete().eq("id", recipeId).eq("user_id", uid);
    if (error) throw error;
  },
};
