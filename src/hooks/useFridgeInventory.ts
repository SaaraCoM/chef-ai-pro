import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fridgeInventoryService } from "@/services/fridgeInventoryService";
import type { FridgeCandidate } from "@/models/fridgeInventory";

export function useFridgeInventory(uid: string | undefined) {
  return useQuery({
    queryKey: ["fridge-inventory", uid],
    queryFn: () => fridgeInventoryService.list(uid!),
    enabled: Boolean(uid),
    staleTime: 30_000,
  });
}

export function useFridgeInventoryMutations(uid: string | undefined) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["fridge-inventory", uid] });

  return {
    save: useMutation({
      mutationFn: ({ candidates, source }: { candidates: FridgeCandidate[]; source: "manual" | "camera" }) => {
        if (!uid) throw new Error("Inicia sesión para guardar tu nevera.");
        return fridgeInventoryService.saveCandidates(uid, candidates, source);
      },
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ itemId, patch }: { itemId: string; patch: Pick<FridgeCandidate, "name" | "quantity" | "unit"> }) => {
        if (!uid) throw new Error("Inicia sesión para editar tu nevera.");
        return fridgeInventoryService.update(uid, itemId, patch);
      },
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (itemId: string) => {
        if (!uid) throw new Error("Inicia sesión para editar tu nevera.");
        return fridgeInventoryService.remove(uid, itemId);
      },
      onSuccess: invalidate,
    }),
  };
}
