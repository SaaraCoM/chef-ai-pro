import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { useUsageLimits } from "./useUsageLimits";
import { usageService } from "@/services/usageService";

const state = vi.hoisted(() => ({ user: { uid: "user" }, isPremium: false }));
vi.mock("@/features/auth/authStore", () => ({ useAuthStore: (selector: (value: typeof state) => unknown) => selector(state) }));
vi.mock("@/services/usageService", () => ({ usageService: { getToday: vi.fn(), countSavedRecipes: vi.fn(), hasEverUsedFridge: vi.fn() } }));
beforeEach(() => {
  vi.mocked(usageService.countSavedRecipes).mockResolvedValue(30);
  vi.mocked(usageService.hasEverUsedFridge).mockResolvedValue(true);
});
function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}
it.each([false, true])("applies the same ten-recipe cap for isPremium=%s", async (premium) => {
  state.isPremium = premium;
  vi.mocked(usageService.getToday).mockResolvedValue({ recipesGeneratedToday: 10, fridgeFeatureUsed: true, date: "2026-09-21" });
  const { result } = renderHook(useUsageLimits, { wrapper });
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current).toMatchObject({ canGenerate: false, recipesLimit: 10, recipesRemaining: 0, canSave: true, canUseFridge: true });
});
it("fails closed when the usage service is unavailable", async () => {
  vi.mocked(usageService.getToday).mockRejectedValue(new Error("offline"));
  const { result } = renderHook(useUsageLimits, { wrapper });
  await waitFor(() => expect(result.current.error).toBe(true));
  expect(result.current.canGenerate).toBe(false);
});
