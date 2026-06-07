import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import { recipeSchema } from "@/models/recipe";
import type { Recipe } from "@/models/recipe";

export interface RecipeImportInput {
  url?: string;
  text?: string;
}

function recipeTitleFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname
      .split("/")
      .map((part) => decodeURIComponent(part).trim())
      .filter(Boolean);
    const last = parts[parts.length - 1] ?? parsed.hostname;
    return last
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return url.replace(/[-_/:.]+/g, " ").replace(/\s+/g, " ").trim();
  }
}

function markAsImported(recipe: Recipe, url: string): Recipe {
  return {
    ...recipe,
    source: "imported",
    sourceUrl: url,
    importedAt: new Date().toISOString(),
    baseServings: recipe.baseServings ?? recipe.servings,
    ingredients: recipe.ingredients.map((ingredient) => ({
      ...ingredient,
      baseQuantity: ingredient.baseQuantity ?? ingredient.quantity,
    })),
  };
}

export class ImportRecipeService {
  async parse(input: RecipeImportInput): Promise<Recipe> {
    try {
      const { data, error } = await supabase.functions.invoke("import-recipe", { body: input });
      if (error) throw new AppError(error.message || "No se pudo importar la receta", "import/request", error);
      if (!data?.recipe) throw new AppError(data?.error || "No se pudo interpretar la receta", "import/empty");
      return data.recipe as Recipe;
    } catch (error) {
      if (!input.url?.trim() || input.text?.trim()) throw error;
      return this.parseFromUrlHint(input.url.trim());
    }
  }

  private async parseFromUrlHint(url: string): Promise<Recipe> {
    const title = recipeTitleFromUrl(url);
    const { data, error } = await supabase.functions.invoke("generate-recipe", {
      body: {
        mainIngredient: "",
        desiredDish: title || "receta importada",
        servings: 2,
        availableTools: [],
        dietaryRestrictions: [],
        availableIngredients: [],
        mode: "classic",
      },
    });

    if (error) throw new AppError(error.message || "No se pudo importar la receta desde la URL", "import/url-fallback", error);
    if (!data?.recipe) throw new AppError(data?.error || "No se pudo interpretar la URL de la receta", "import/url-empty");

    const validation = recipeSchema.safeParse(data.recipe);
    if (!validation.success) {
      throw new AppError("La receta importada no cumple el esquema esperado.", "import/url-schema", validation.error);
    }

    return markAsImported(validation.data, url);
  }
}

export const importRecipeService = new ImportRecipeService();
