 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } }import { supabase } from "@/integrations/supabase/client";



class RecipePersistenceSanitizer {
  sanitize(recipe) {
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

   persistableImageUrl(value) {
    if (!value) return undefined;
    const clean = value.trim();
    if (!clean) return undefined;
    if (clean.startsWith("data:")) return undefined;
    return clean;
  }
}

class RecipePersistenceError extends Error {
  constructor(error) {
    super(RecipePersistenceError.messageFor(error));
    this.name = "RecipePersistenceError";
  }

   static messageFor(error) {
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

function isUuid(value) {
  return !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function rowToRecipe(row) {
  const r = (_nullishCoalesce(row.data, () => ( {}))) ;
  return {
    ...r,
    id: row.id,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

export const firestoreService = {
  async saveRecipe(uid, recipe) {
    const safeRecipe = persistenceSanitizer.sanitize(recipe);
    const databaseId = isUuid(recipe.id) ? recipe.id : undefined;
    const payload = {
      ...(databaseId ? { id: databaseId } : {}),
      user_id: uid,
      title: safeRecipe.title,
      data: safeRecipe ,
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

  async listRecipes(uid) {
    const { data, error } = await supabase
      .from("recipes")
      .select("id, data, created_at, updated_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (_nullishCoalesce(data, () => ( []))).map(rowToRecipe);
  },

  async getRecipe(uid, recipeId) {
    const { data, error } = await supabase
      .from("recipes")
      .select("id, data, created_at, updated_at")
      .eq("id", recipeId)
      .eq("user_id", uid)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToRecipe(data) : null;
  },

  async findRecipeBySourceUrl(uid, canonicalUrl) {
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

  async deleteRecipe(uid, recipeId) {
    const { error } = await supabase.from("recipes").delete().eq("id", recipeId).eq("user_id", uid);
    if (error) throw error;
  },
};
