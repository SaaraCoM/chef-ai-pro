import { expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { normalizePreferences } from "./profileService";
import { resolveVisualMode } from "@/models/visualSupport";
it("retains accessibility preferences when reading a profile", () => {
  const preferences = normalizePreferences({ functionalDiversity: true, visualSupport: "auto" });
  expect(preferences.functionalDiversity).toBe(true);
  expect(resolveVisualMode(preferences)).toBe("pictograms");
});
it("allows an explicit mode to override automatic selection", () => {
  expect(resolveVisualMode(normalizePreferences({ functionalDiversity: true, visualSupport: "text" }))).toBe("text");
  expect(resolveVisualMode(normalizePreferences({ functionalDiversity: "false", visualSupport: "invalid" }))).toBe("photos");
});
