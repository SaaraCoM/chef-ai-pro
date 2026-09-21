import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/authStore";
import { usageService } from "@/services/usageService";
import { FREE_LIMITS } from "@/core/constants";

export interface UsageSummary {
  isPremium: boolean;
  recipesToday: number;
  recipesLimit: number;
  recipesRemaining: number;
  savedCount: number;
  savedLimit: number;
  savedRemaining: number;
  canGenerate: boolean;
  canSave: boolean;
  canUseFridge: boolean;
  fridgeEverUsed: boolean;
  loading: boolean;
  error: boolean;
  retry: () => void;
}

export function useUsageLimits(): UsageSummary {
  const user = useAuthStore((s) => s.user);
  const isPremium = useAuthStore((s) => s.isPremium);

  const todayQ = useQuery({
    queryKey: ["usage", "today", user?.uid],
    queryFn: () => usageService.getToday(user!.uid),
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const savedQ = useQuery({
    queryKey: ["usage", "saved-count", user?.uid],
    queryFn: () => usageService.countSavedRecipes(user!.uid),
    enabled: !!user,
    staleTime: 30_000,
  });

  const fridgeQ = useQuery({
    queryKey: ["usage", "fridge-ever", user?.uid],
    queryFn: () => usageService.hasEverUsedFridge(user!.uid),
    enabled: !!user,
    staleTime: 30_000,
  });

  const recipesToday = todayQ.data?.recipesGeneratedToday ?? 0;
  const savedCount = savedQ.data ?? 0;
  const fridgeEverUsed = fridgeQ.data ?? false;
  const recipesLimit = FREE_LIMITS.dailyRecipes;
  const savedLimit = FREE_LIMITS.savedRecipes;

  return {
    isPremium,
    recipesToday,
    recipesLimit,
    recipesRemaining: Math.max(0, recipesLimit - recipesToday),
    savedCount,
    savedLimit,
    savedRemaining: Math.max(0, savedLimit - savedCount),
    canGenerate: !!user && todayQ.isSuccess && recipesToday < recipesLimit,
    canSave: !!user,
    canUseFridge: !!user,
    fridgeEverUsed,
    loading: todayQ.isLoading || savedQ.isLoading || fridgeQ.isLoading,
    error: todayQ.isError,
    retry: () => { void todayQ.refetch(); },
  };
}

export function useInvalidateUsage() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  return () => {
    if (!user) return;
    qc.invalidateQueries({ queryKey: ["usage", "today", user.uid] });
    qc.invalidateQueries({ queryKey: ["usage", "saved-count", user.uid] });
    qc.invalidateQueries({ queryKey: ["usage", "fridge-ever", user.uid] });
  };
}
