import { useId } from "react";
import { useTranslation } from "@/i18n/LanguageProvider";
import { cookingVisualCopy } from "@/i18n/cookingVisuals";
import type { UserPreferences } from "@/models/appUser";

type Preferences = Pick<UserPreferences, "functionalDiversity" | "visualSupport">;
export function VisualPreferences({ value, onChange }: { value: Preferences; onChange: (next: Preferences) => void }) {
  const id = useId();
  const { language } = useTranslation();
  const copy = cookingVisualCopy(language);
  return <fieldset className="min-w-0 space-y-3 rounded-xl border border-border p-4">
    <legend className="px-1 font-semibold">{copy.title}</legend>
    <label className="flex min-h-12 cursor-pointer items-center gap-3">
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#a63a1c]" checked={value.functionalDiversity === true}
        onChange={(event) => onChange({ ...value, functionalDiversity: event.target.checked })} />
      <span>{copy.diversity}</span>
    </label>
    <label className="block text-sm font-medium" htmlFor={id}>{copy.title}</label>
    <select id={id} value={value.visualSupport ?? "auto"} aria-describedby={`${id}-hint`}
      className="min-h-12 w-full rounded-lg border border-input bg-background px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      onChange={(event) => onChange({ ...value, visualSupport: event.target.value as Preferences["visualSupport"] })}>
      {(["auto", "pictograms", "photos", "text"] as const).map((mode) => <option key={mode} value={mode}>{copy[mode]}</option>)}
    </select>
    <p id={`${id}-hint`} className="text-sm text-muted-foreground">{copy.preferenceHint}</p>
  </fieldset>;
}
