import { firestoreService } from "@/services/firestoreService";
import { geminiRecipeAIService } from "@/services/geminiRecipeAIService";
import type { Recipe } from "@/models/recipe";
import type { RecipeRequest } from "@/models/recipeRequest";

export const recipeRepository = {
  generate: (req: RecipeRequest) => geminiRecipeAIService.generateRecipe(req),
  save: (uid: string, recipe: Recipe) => firestoreService.saveRecipe(uid, recipe),
  list: (uid: string) => firestoreService.listRecipes(uid),
  get: (uid: string, recipeId: string) => firestoreService.getRecipe(uid, recipeId),
  remove: (uid: string, recipeId: string) => firestoreService.deleteRecipe(uid, recipeId),
  toggleFavorite: (uid: string, recipe: Recipe, isFavorite: boolean) =>
    firestoreService.saveRecipe(uid, { ...recipe, isFavorite }),
};