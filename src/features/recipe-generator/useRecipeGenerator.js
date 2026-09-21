import { useMutation } from "@tanstack/react-query";
import { recipeRepository } from "@/repositories/recipeRepository";


export function useRecipeGenerator() {
  return useMutation({
    mutationFn: (req) => recipeRepository.generate(req),
  });
}