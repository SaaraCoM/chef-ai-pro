import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PdfExportButton } from "./PdfExportButton";
import { useAuthStore } from "@/features/auth/authStore";
import { emptyPreferences, type UserProfile } from "@/models/appUser";
import { recipeSchema } from "@/models/recipe";
import { pdfService } from "@/services/pdfService";
import { toast } from "sonner";
vi.mock("@/services/pdfService", () => ({ pdfService: { download: vi.fn(), share: vi.fn() } }));
vi.mock("@/i18n/LanguageProvider", () => ({ useTranslation: () => ({ text: (_en: string, es: string) => es }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), warning: vi.fn(), info: vi.fn(), error: vi.fn() } }));
const recipe = recipeSchema.parse({ title: "Tomate", summary: {}, keyPoints: {} });
const profile: UserProfile = { id: "one", email: null, displayName: null, plan: "free", isCreator: false,
  subscriptionStatus: "none", stripeCustomerId: null, stripeSubscriptionId: null, premiumExpiresAt: null, preferences: emptyPreferences() };
beforeEach(() => vi.resetAllMocks());
afterEach(() => { cleanup(); useAuthStore.setState({ profile: null }); });
it.each([
  [true, "auto"], [false, "pictograms"], [true, "text"], [true, "photos"], [false, "auto"],
] as const)("exports the selected mode: diversity=%s mode=%s", async (functionalDiversity, visualSupport) => {
  useAuthStore.setState({ profile: { ...profile, preferences: { ...profile.preferences, functionalDiversity, visualSupport } } });
  render(<PdfExportButton recipe={recipe} />);
  fireEvent.click(screen.getByRole("button", { name: "PDF avanzado" }));
  await waitFor(() => expect(pdfService.download).toHaveBeenCalledWith(recipe, expect.objectContaining({ functionalDiversity })));
});
it("waits for profile preferences", () => {
  useAuthStore.setState({ profile: null });
  render(<PdfExportButton recipe={recipe} />);
  expect(screen.getByRole("button", { name: "PDF avanzado" })).toBeDisabled();
});
it("reports missing images after download", async () => {
  useAuthStore.setState({ profile });
  vi.mocked(pdfService.download).mockImplementation(async (_recipe, options) => { options?.onMissingPictograms?.(); });
  render(<PdfExportButton recipe={recipe} />);
  fireEvent.click(screen.getByRole("button", { name: "PDF avanzado" }));
  await waitFor(() => expect(toast.warning).toHaveBeenCalled());
});

it("shares using the current profile template and falls back to download", async () => {
  const share = vi.fn();
  Object.defineProperty(navigator, "share", { configurable: true, value: share });
  useAuthStore.setState({ profile: { ...profile, preferences: { ...profile.preferences, functionalDiversity: true } } });
  vi.mocked(pdfService.share).mockResolvedValue(false);
  render(<PdfExportButton recipe={recipe} />);
  fireEvent.click(screen.getByRole("button", { name: "Compartir" }));
  await waitFor(() => expect(pdfService.download).toHaveBeenCalledWith(recipe, expect.objectContaining({ functionalDiversity: true })));
  expect(pdfService.share).toHaveBeenCalledWith(recipe, expect.objectContaining({ functionalDiversity: true }));
  Reflect.deleteProperty(navigator, "share");
});
