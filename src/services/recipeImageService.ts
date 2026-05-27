import { supabase } from "@/integrations/supabase/client";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";

async function callImage(prompt: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.functions.invoke("generate-recipe-image", { body: { prompt } });
    if (error) return null;
    return (data?.imageUrl as string) ?? null;
  } catch {
    return null;
  }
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