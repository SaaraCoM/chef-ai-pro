import { firestoreService } from "@/services/firestoreService";
import { geminiRecipeAIService } from "@/services/geminiRecipeAIService";



export const recipeRepository = {
  generate: (req) => geminiRecipeAIService.generateRecipe(req),
  save: (uid, recipe) => firestoreService.saveRecipe(uid, recipe),
  list: (uid) => firestoreService.listRecipes(uid),
  get: (uid, recipeId) => firestoreService.getRecipe(uid, recipeId),
  findBySourceUrl: (uid, canonicalUrl) => firestoreService.findRecipeBySourceUrl(uid, canonicalUrl),
  remove: (uid, recipeId) => firestoreService.deleteRecipe(uid, recipeId),
};
