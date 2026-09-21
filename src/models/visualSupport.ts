import type { UserPreferences } from "./appUser";
export type VisualMode = "pictograms" | "photos" | "text";
export function resolveVisualMode(preferences?: Pick<UserPreferences, "visualSupport" | "functionalDiversity">): VisualMode {
  const explicit = preferences?.visualSupport;
  if (explicit === "pictograms" || explicit === "photos" || explicit === "text") return explicit;
  return preferences?.functionalDiversity ? "pictograms" : "photos";
}
