import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fridgeInventoryService } from "@/services/fridgeInventoryService";


export function useFridgeInventory(uid) {
  return useQuery({
    queryKey: ["fridge-inventory", uid],
    queryFn: () => fridgeInventoryService.list(uid),
    enabled: Boolean(uid),
    staleTime: 30000,
  });
}

export function useFridgeInventoryMutations(uid) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["fridge-inventory", uid] });

  return {
    save: useMutation({
      mutationFn: ({ candidates, source }) => {
        if (!uid) throw new Error("Inicia sesión para guardar tu nevera.");
        return fridgeInventoryService.saveCandidates(uid, candidates, source);
      },
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ itemId, patch }) => {
        if (!uid) throw new Error("Inicia sesión para editar tu nevera.");
        return fridgeInventoryService.update(uid, itemId, patch);
      },
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (itemId) => {
        if (!uid) throw new Error("Inicia sesión para editar tu nevera.");
        return fridgeInventoryService.remove(uid, itemId);
      },
      onSuccess: invalidate,
    }),
  };
}
