import { useMutation } from "@tanstack/react-query";
import { recipeRepository } from "@/repositories/recipeRepository";
import type { RecipeRequest } from "@/models/recipeRequest";

export function useRecipeGenerator() {
  return useMutation({
    mutationFn: (req: RecipeRequest) => recipeRepository.generate(req),
  });
}