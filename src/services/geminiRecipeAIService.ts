import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import { recipeSchema, type Recipe } from "@/models/recipe";
import type { RecipeRequest } from "@/models/recipeRequest";

export const geminiRecipeAIService = {
  async generateRecipe(req: RecipeRequest): Promise<Recipe> {
    const { data, error } = await supabase.functions.invoke("generate-recipe", { body: req });
    if (error) {
      throw new AppError(error.message || "Error al generar la receta", "ai/request", error);
    }
    if (!data?.recipe) {
      throw new AppError(data?.error || "Respuesta vacía de la IA", "ai/empty");
    }

    const candidate = data.recipe as Recipe;
    if (!candidate.servings || candidate.servings <= 0) candidate.servings = req.servings;

    const validation = recipeSchema.safeParse(candidate);
    if (!validation.success) {
      throw new AppError("La receta generada no cumple el esquema esperado.", "ai/schema", validation.error);
    }
    const recipe = validation.data;
    recipe.baseServings = recipe.servings;
    recipe.ingredients = recipe.ingredients.map((i) => ({ ...i, baseQuantity: i.quantity }));
    return recipe;
  },
};