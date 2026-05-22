import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { recipeRepository } from "@/repositories/recipeRepository";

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