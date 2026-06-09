import { AppError } from "@/core/errors";
import { supabase } from "@/integrations/supabase/client";
import { recipeSchema, type Recipe } from "@/models/recipe";
import type { RecipeRequest } from "@/models/recipeRequest";

const GENERATION_TIMEOUT_MS = 28000;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      reject(new AppError("La IA esta tardando demasiado. Prueba con una peticion mas concreta.", "ai/timeout"));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function normalizeRecipe(candidate: Recipe, req: RecipeRequest): Recipe {
  if (!candidate.servings || candidate.servings <= 0) candidate.servings = req.servings;

  const validation = recipeSchema.safeParse(candidate);
  if (!validation.success) {
    throw new AppError("La receta generada no cumple el esquema esperado.", "ai/schema", validation.error);
  }

  const recipe = validation.data;
  recipe.baseServings = recipe.servings;
  recipe.ingredients = recipe.ingredients.map((ingredient) => ({
    ...ingredient,
    baseQuantity: ingredient.quantity,
  }));
  return recipe;
}

class GeminiRecipeAIService {
  async generateRecipe(req: RecipeRequest): Promise<Recipe> {
    const { data, error } = await withTimeout(
      supabase.functions.invoke("generate-recipe", { body: req }),
      GENERATION_TIMEOUT_MS,
    );
    if (error) {
      throw new AppError(error.message || "Error al generar la receta", "ai/request", error);
    }
    if (data?.error) {
      throw new AppError(data.error, "ai/backend", data);
    }
    if (!data?.recipe) {
      throw new AppError("Respuesta vacia de la IA", "ai/empty");
    }

    return normalizeRecipe(data.recipe as Recipe, req);
  }
}

export const geminiRecipeAIService = new GeminiRecipeAIService();
