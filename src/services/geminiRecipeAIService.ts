import { env, isConfigured } from "@/core/env";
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
    if (!isConfigured) {
      throw new AppError(
        "Supabase no esta configurado. Revisa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY o VITE_SUPABASE_ANON_KEY en Vercel.",
        "ai/supabase-config",
        { hasUrl: !!env.supabaseUrl, hasAnonKey: !!env.supabaseAnonKey },
      );
    }

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.access_token) {
      throw new AppError("Inicia sesion para generar recetas.", "ai/auth");
    }

    try {
      return await this.generateWithEdgeFunction(req);
    } catch (error) {
      if (!this.shouldUseVercelFallback(error)) throw error;
      return this.generateWithVercelApi(req, sessionData.session.access_token);
    }
  }

  private async generateWithEdgeFunction(req: RecipeRequest): Promise<Recipe> {
    const { data, error } = await withTimeout(
      supabase.functions.invoke("generate-recipe", { body: req }),
      GENERATION_TIMEOUT_MS,
    );
    if (error) throw this.toGenerationError(error);
    if (data?.error) {
      throw new AppError(data.error, "ai/backend", data);
    }
    if (!data?.recipe) {
      throw new AppError("Respuesta vacia de la IA", "ai/empty");
    }

    return normalizeRecipe(data.recipe as Recipe, req);
  }

  private async generateWithVercelApi(req: RecipeRequest, accessToken: string): Promise<Recipe> {
    const response = await withTimeout(
      fetch("/api/generate-recipe", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(req),
      }),
      GENERATION_TIMEOUT_MS,
    );

    const data = await response.json().catch(() => null);
    if (data?.error) {
      throw new AppError(data.error, "ai/vercel-api", data);
    }
    if (!response.ok) {
      throw new AppError("No se pudo generar la receta desde Vercel.", "ai/vercel-api", data);
    }
    if (!data?.recipe) {
      throw new AppError("Respuesta vacia de la IA", "ai/empty");
    }

    return normalizeRecipe(data.recipe as Recipe, req);
  }

  private shouldUseVercelFallback(error: unknown): boolean {
    const code = error instanceof AppError ? error.code ?? "" : "";
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return code === "ai/edge-unreachable"
      || code === "ai/edge-non-2xx"
      || code === "ai/request"
      || code === "ai/backend"
      || message.includes("edge function returned a non-2xx status code")
      || message.includes("failed to send a request to the edge function")
      || message.includes("functionshttperror")
      || message.includes("function not found");
  }

  private toGenerationError(error: unknown): AppError {
    const message = error instanceof Error ? error.message : String(error);
    const normalized = message.toLowerCase();
    if (normalized.includes("failed to send a request to the edge function")) {
      return new AppError(
        "No se pudo contactar con la Edge Function generate-recipe. Revisa que exista y este desplegada en Supabase.",
        "ai/edge-unreachable",
        error,
      );
    }

    if (normalized.includes("edge function returned a non-2xx status code")) {
      return new AppError(
        "La Edge Function generate-recipe devolvio error. Se intentara generar desde la API de Vercel.",
        "ai/edge-non-2xx",
        error,
      );
    }

    return new AppError(message || "Error al generar la receta", "ai/request", error);
  }
}

export const geminiRecipeAIService = new GeminiRecipeAIService();
