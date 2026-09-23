import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import { recipeImageStorageService } from "@/services/recipeImageStorageService";

interface ImageCallResult {
  imageUrl: string | null;
  rateLimited: boolean;
  retryable: boolean;
}

async function callVercelImage(prompt: string, type: "COVER" | "STEP_REFERENCE" | "ARASSAC_PICTOGRAM"): Promise<ImageCallResult> {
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
      body: JSON.stringify({ prompt, description: prompt, type }),
      signal: AbortSignal.timeout(60_000),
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

async function callImage(prompt: string, type: "COVER" | "STEP_REFERENCE" | "ARASSAC_PICTOGRAM"): Promise<string | null> {
  const vercel = await callVercelImage(prompt, type);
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
    const prompt = `Foto realista y apetitosa de un plato emplatado profesionalmente: "${recipe.title}". ${recipe.summary.whatItIs}. Estilo fotografía gastronómica, luz natural, fondo desenfocado, primer plano del plato. Sin texto.`;
    return callImage(prompt, "COVER");
  },

  async forStep(recipe: Recipe, step: RecipeStep, index: number): Promise<string | null> {
    const ing = step.stepIngredients?.slice(0, 6).join(", ") || "";
    const prompt = `Detailed culinary process photograph for step ${index + 1} of recipe "${recipe.title}". Show exactly this action: ${step.text}. Visible ingredients: ${ing || "the ingredients named in the instruction"}. Realistic food photography, clear hands and utensils, overhead or 45-degree view, natural light, accurate food textures, no text, no logos, no decorative plating that hides the action.`;
    return callImage(prompt, "STEP_REFERENCE");
  },
};
