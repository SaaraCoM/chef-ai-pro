import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import { recipeImageStorageService } from "@/services/recipeImageStorageService";
import { buildRecipeCoverPrompt, buildRecipeStepPrompt } from "@/services/recipeImagePrompt";

interface ImageCallResult {
  imageUrl: string | null;
  rateLimited: boolean;
  retryable: boolean;
}

async function callVercelImage(prompt: string, type: "COVER" | "STEP_REFERENCE" | "ARASSAC_PICTOGRAM", signal?: AbortSignal): Promise<ImageCallResult> {
  try {
    signal?.throwIfAborted();
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return { imageUrl: null, rateLimited: false, retryable: false };

    const response = await fetch("/api/generate-recipe-image", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt, description: prompt, type }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000),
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
    signal?.throwIfAborted();
    console.warn("No se pudo contactar con Vercel para generar imagen", error);
    return { imageUrl: null, rateLimited: false, retryable: true };
  }
}

async function callImage(prompt: string, type: "COVER" | "STEP_REFERENCE" | "ARASSAC_PICTOGRAM", signal?: AbortSignal): Promise<string | null> {
  const vercel = await callVercelImage(prompt, type, signal);
  signal?.throwIfAborted();
  if (vercel.rateLimited) return null;
  const imageUrl = vercel.imageUrl;
  if (!imageUrl) return null;
  return recipeImageStorageService.persist(imageUrl);
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

export const recipeImageService = {
  async forRecipe(recipe: Recipe): Promise<string | null> {
    return callImage(buildRecipeCoverPrompt(recipe), "COVER");
  },

  async forStep(recipe: Recipe, step: RecipeStep, index: number, signal?: AbortSignal): Promise<string | null> {
    return callImage(buildRecipeStepPrompt(recipe, step, index), "STEP_REFERENCE", signal);
  },
};
