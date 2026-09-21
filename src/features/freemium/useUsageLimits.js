 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/authStore";
import { usageService } from "@/services/usageService";
import { FREE_LIMITS } from "@/core/constants";


















export function useUsageLimits() {
  const user = useAuthStore((s) => s.user);
  const isPremium = useAuthStore((s) => s.isPremium);

  const todayQ = useQuery({
    queryKey: ["usage", "today", _optionalChain([user, 'optionalAccess', _ => _.uid])],
    queryFn: () => usageService.getToday(user.uid),
    enabled: !!user,
    staleTime: 30000,
    refetchInterval: 30000,
  });

  const savedQ = useQuery({
    queryKey: ["usage", "saved-count", _optionalChain([user, 'optionalAccess', _2 => _2.uid])],
    queryFn: () => usageService.countSavedRecipes(user.uid),
    enabled: !!user,
    staleTime: 30000,
  });

  const fridgeQ = useQuery({
    queryKey: ["usage", "fridge-ever", _optionalChain([user, 'optionalAccess', _3 => _3.uid])],
    queryFn: () => usageService.hasEverUsedFridge(user.uid),
    enabled: !!user,
    staleTime: 30000,
  });

  const recipesToday = _nullishCoalesce(_optionalChain([todayQ, 'access', _4 => _4.data, 'optionalAccess', _5 => _5.recipesGeneratedToday]), () => ( 0));
  const savedCount = _nullishCoalesce(savedQ.data, () => ( 0));
  const fridgeEverUsed = _nullishCoalesce(fridgeQ.data, () => ( false));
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
