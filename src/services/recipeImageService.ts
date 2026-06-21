import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import { recipeImageStorageService } from "@/services/recipeImageStorageService";

async function callEdgeImage(prompt: string, details?: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.functions.invoke("generate-recipe-image", { body: { prompt, details } });
    if (error) return null;
    return (data?.imageUrl as string) ?? null;
  } catch {
    return null;
  }
}

async function callVercelImage(prompt: string, details?: string): Promise<string | null> {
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
      body: JSON.stringify({ prompt, details }),
    });

    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    return typeof data?.imageUrl === "string" ? data.imageUrl : null;
  } catch {
    return null;
  }
}

async function callImage(prompt: string, details?: string): Promise<string | null> {
  const edgeImage = await callEdgeImage(prompt, details);
  const imageUrl = edgeImage ?? await callVercelImage(prompt, details);
  if (!imageUrl) return null;
  return recipeImageStorageService.persist(imageUrl);
}

export const recipeImageService = {
  async forRecipe(recipe: Recipe, details?: string): Promise<string | null> {
    const prompt = `Foto realista y apetitosa de un plato emplatado profesionalmente: "${recipe.title}". ${recipe.summary.whatItIs}. Estilo fotografía gastronómica, luz natural, fondo desenfocado, primer plano del plato. Sin texto.`;
    return callImage(prompt, details);
  },

  async forStep(recipe: Recipe, step: RecipeStep, index: number): Promise<string | null> {
    const ing = step.stepIngredients?.slice(0, 6).join(", ") || "";
    const prompt = `Foto orientativa del paso ${index + 1} de la receta "${recipe.title}": ${step.text}. Ingredientes visibles: ${ing}. Estilo fotografía culinaria realista, perspectiva cenital o lateral, sin texto.`;
    return callImage(prompt);
  },
};
