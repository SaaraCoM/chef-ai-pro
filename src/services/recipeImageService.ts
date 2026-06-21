import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import { recipeImageStorageService } from "@/services/recipeImageStorageService";

interface ImageCallResult {
  imageUrl: string | null;
  rateLimited: boolean;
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
    if (error) return { imageUrl: null, rateLimited: isRateLimitedError(error) };
    return { imageUrl: (data?.imageUrl as string) ?? null, rateLimited: false };
  } catch {
    return { imageUrl: null, rateLimited: false };
  }
}

async function callVercelImage(prompt: string): Promise<string | null> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return null;

    const response = await fetch("/api/generate-recipe-image", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    return typeof data?.imageUrl === "string" ? data.imageUrl : null;
  } catch {
    return null;
  }
}

async function callImage(prompt: string): Promise<string | null> {
  const edge = await callEdgeImage(prompt);
  const imageUrl = edge.imageUrl ?? (edge.rateLimited ? null : await callVercelImage(prompt));
  if (!imageUrl) return null;
  return recipeImageStorageService.persist(imageUrl);
}

export const recipeImageService = {
  async forRecipe(recipe: Recipe): Promise<string | null> {
    const prompt = `Foto realista y apetitosa de un plato emplatado profesionalmente: "${recipe.title}". ${recipe.summary.whatItIs}. Estilo fotografía gastronómica, luz natural, fondo desenfocado, primer plano del plato. Sin texto.`;
    return callImage(prompt);
  },

  async forStep(recipe: Recipe, step: RecipeStep, index: number): Promise<string | null> {
    const ing = step.stepIngredients?.slice(0, 6).join(", ") || "";
    const prompt = `Foto orientativa del paso ${index + 1} de la receta "${recipe.title}": ${step.text}. Ingredientes visibles: ${ing}. Estilo fotografía culinaria realista, perspectiva cenital o lateral, sin texto.`;
    return callImage(prompt);
  },
};
