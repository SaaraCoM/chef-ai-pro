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

async function generateWithVercelApi(req: RecipeRequest): Promise<Recipe> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new AppError("Inicia sesion para generar recetas.", "ai/auth");
  }

  const response = await fetch("/api/generate-recipe", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(req),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new AppError(data?.error || "No se pudo generar la receta", "ai/vercel-api");
  }
  if (!data?.recipe) {
    throw new AppError(data?.error || "Respuesta vacia de la IA", "ai/vercel-empty");
  }

  return normalizeRecipe(data.recipe as Recipe, req);
}

class GeminiRecipeAIService {
  async generateRecipe(req: RecipeRequest): Promise<Recipe> {
    try {
      const { data, error } = await withTimeout(
        supabase.functions.invoke("generate-recipe", { body: req }),
        GENERATION_TIMEOUT_MS,
      );
      if (error) {
        throw new AppError(error.message || "Error al generar la receta", "ai/request", error);
      }
      if (!data?.recipe) {
        throw new AppError(data?.error || "Respuesta vacia de la IA", "ai/empty");
      }

      return normalizeRecipe(data.recipe as Recipe, req);
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      const shouldFallback =
        message.includes("failed to send")
        || message.includes("proveedor de ia")
        || message.includes("edge function returned")
        || message.includes("json invalido")
        || message.includes("json inv");
      if (!shouldFallback) throw error;
      return generateWithVercelApi(req);
    }
  }
}

export const geminiRecipeAIService = new GeminiRecipeAIService();
