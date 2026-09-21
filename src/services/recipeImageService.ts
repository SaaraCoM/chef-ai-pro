import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import { recipeImageStorageService } from "@/services/recipeImageStorageService";
import { requestStepVisuals } from "@/services/stepVisualService";

interface ImageCallResult {
  imageUrl: string | null;
  rateLimited: boolean;
  retryable: boolean;
}

function isRateLimitedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const row = error as {
    message?: unknown;
    name?: unknown;
    status?: unknown;
    context?: { status?: unknown };
  };
  const status = typeof row.status === "number" ? row.status : row.context?.status;
  const text = `${String(row.name ?? "")} ${String(row.message ?? "")}`.toLowerCase();
  return status === 429
    || text.includes("429")
    || text.includes("rate_limited")
    || text.includes("too many")
    || text.includes("demasiadas");
}

async function callEdgeImage(prompt: string): Promise<ImageCallResult> {
  try {
    const { data, error } = await supabase.functions.invoke("generate-recipe-image", { body: { prompt } });
    if (error) {
      return {
        imageUrl: null,
        rateLimited: isRateLimitedError(error),
        retryable: isRetryableImageError(error),
      };
    }
    return { imageUrl: (data?.imageUrl as string) ?? null, rateLimited: false, retryable: false };
  } catch (error) {
    console.warn("No se pudo generar imagen con Supabase Edge", error);
    return { imageUrl: null, rateLimited: false, retryable: true };
  }
}

async function callVercelImage(prompt: string): Promise<ImageCallResult> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return { imageUrl: null, rateLimited: false, retryable: false };

    const response = await fetch("/api/generate-recipe-image", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.warn("No se pudo generar imagen con Vercel", {
        status: response.status,
        error: data?.error,
      });
      return {
        imageUrl: null,
        rateLimited: response.status === 429,
        retryable: isRetryableStatus(response.status),
      };
    }
    const imageUrl = typeof data?.imageUrl === "string" ? data.imageUrl : null;
    return {
      imageUrl,
      rateLimited: false,
      retryable: !imageUrl,
    };
  } catch (error) {
    console.warn("No se pudo contactar con Vercel para generar imagen", error);
    return { imageUrl: null, rateLimited: false, retryable: true };
  }
}

async function callImage(prompt: string): Promise<string | null> {
  const vercel = await callVercelImage(prompt);
  if (vercel.rateLimited) return null;
  const imageUrl = vercel.imageUrl ?? (vercel.retryable ? (await callEdgeImage(prompt)).imageUrl : null);
  if (!imageUrl) return null;
  return recipeImageStorageService.persist(imageUrl);
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function isRetryableImageError(error: unknown): boolean {
  if (!error || typeof error !== "object") return true;
  const row = error as { status?: unknown; context?: { status?: unknown } };
  const status = typeof row.status === "number" ? row.status : row.context?.status;
  return typeof status === "number" ? isRetryableStatus(status) : true;
}

export const recipeImageService = {
  async forRecipe(recipe: Recipe): Promise<string | null> {
    const prompt = `Foto realista y apetitosa de un plato emplatado profesionalmente: "${recipe.title}". ${recipe.summary.whatItIs}. Estilo fotografía gastronómica, luz natural, fondo desenfocado, primer plano del plato. Sin texto.`;
    return callImage(prompt);
  },

  async forStep(recipe: Recipe, step: RecipeStep, index: number): Promise<string | null> {
    const ing = step.stepIngredients?.slice(0, 6).join(", ") || "";
    try {
      const visuals = await requestStepVisuals(
        "photos",
        `${step.text} ${ing}`.trim(),
        step.stepIngredients?.slice(0, 8) ?? [],
        "es",
      );
      const pexelsUrl = visuals.find((visual) => visual.type === "photo")?.url;
      if (pexelsUrl) return recipeImageStorageService.persist(pexelsUrl);
    } catch (error) {
      console.warn("No se pudo obtener una referencia de Pexels; se usará el fallback de imagen", error);
    }

    const prompt = `Foto orientativa del paso ${index + 1} de la receta "${recipe.title}": ${step.text}. Ingredientes visibles: ${ing}. Estilo fotografía culinaria realista, perspectiva cenital o lateral, sin texto.`;
    return callImage(prompt);
  },
};
