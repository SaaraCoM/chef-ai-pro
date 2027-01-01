import { supabase } from "@/integrations/supabase/client";
import { apiUrl } from "@/core/env";
import type { Recipe } from "@/models/recipe";

export interface AdjustChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AdjustRecipeResult {
  reply: string;
  updatedRecipe: Recipe | null;
}

export const recipeAdjustService = {
  async adjust(
    recipe: Recipe,
    message: string,
    history: AdjustChatMessage[],
  ): Promise<AdjustRecipeResult> {
    const cleanMessage = message.trim();
    if (!cleanMessage) throw new Error("Escribe qué quieres cambiar de la receta.");

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error("Inicia sesión para usar el chef IA de ajuste.");

    const response = await fetch(apiUrl("/api/adjust-recipe"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipe,
        message: cleanMessage,
        history: history.slice(-8),
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data || typeof data.reply !== "string") {
      throw new Error(data?.error || "No se pudo ajustar la receta en este momento.");
    }

    const candidate = data.updatedRecipe && typeof data.updatedRecipe === "object"
      ? ({
          ...recipe,
          ...data.updatedRecipe,
          id: recipe.id,
          imageUrl: recipe.imageUrl ?? data.updatedRecipe.imageUrl,
          isFavorite: recipe.isFavorite,
        } as Recipe)
      : null;

    return {
      reply: data.reply,
      updatedRecipe: candidate,
    };
  },
};
