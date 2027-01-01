import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { recipeRepository } from "@/repositories/recipeRepository";
import type { Recipe } from "@/models/recipe";

export function useSavedRecipes(uid: string | undefined) {
  return useQuery({
    queryKey: ["recipes", uid],
    queryFn: () => recipeRepository.list(uid!),
    enabled: !!uid,
  });
}

export function useDeleteRecipe(uid: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => recipeRepository.remove(uid!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recipes", uid] }),
  });
}

export function useToggleFavorite(uid: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ recipe, isFavorite }: { recipe: Recipe; isFavorite: boolean }) =>
      recipeRepository.toggleFavorite(uid!, recipe, isFavorite),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recipes", uid] }),
  });
}