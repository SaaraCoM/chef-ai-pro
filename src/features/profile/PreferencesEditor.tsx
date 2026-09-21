import type { ReactNode } from "react";
import { VisualPreferences } from "@/components/VisualPreferences";
import { ChefHat, GraduationCap, Leaf, ShieldAlert, WalletCards } from "lucide-react";
import { COMMON_TOOLS, DIETARY_PRESETS } from "@/core/constants";
import { SectionCard } from "@/components/SectionCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { UserPreferences } from "@/models/appUser";
import { COOKING_LEVEL_OPTIONS, INTOLERANCE_OPTIONS } from "./preferenceOptions";
import { useTranslation } from "@/i18n/LanguageProvider";
import type { TranslationKey } from "@/i18n/translations";
import { localizeDomainLabel } from "@/i18n/domainLabels";

interface Props {
  value: UserPreferences;
  onChange: (next: UserPreferences) => void;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "motion-chip rounded-full border px-4 py-2 text-sm",
        active
          ? "border-primary bg-primary text-primary-foreground shadow-elegant"
          : "border-border bg-card hover:border-primary/50"
      )}
    >
      {children}
    </button>
  );
}

function toggle<T extends string>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((v) => v !== item) : [...list, item];
}

export function PreferencesEditor({ value, onChange }: Props) {
  const { language, t, text } = useTranslation();
  return (
    <div className="space-y-6">
      <VisualPreferences value={value} onChange={(next) => onChange({ ...value, ...next })} />
      <SectionCard title={text("Cooking profile", "Perfil de cocina")} icon={<GraduationCap className="h-5 w-5" />}>
        <p className="mb-4 text-sm text-muted-foreground">
          {text("This changes how NotCooked explains steps, prioritizes budget and adapts cooking mode.", "Esto cambia cómo NotCooked explica los pasos, prioriza el presupuesto y adapta el modo cocina.")}
        </p>
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <p className="mb-2 text-sm font-semibold">{text("Cooking level", "Nivel de cocina")}</p>
            <div className="flex flex-wrap gap-2">
              {COOKING_LEVEL_OPTIONS.map((option) => (
                <Chip
                  key={option.id}
                  active={value.cookingLevel === option.id}
                  onClick={() => onChange({ ...value, cookingLevel: option.id })}
                >
                  {t(`cooking.level.${option.id}` as TranslationKey)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="weeklyBudget" className="flex items-center gap-2">
              <WalletCards className="h-4 w-4 text-primary" />
              {text("Weekly budget", "Presupuesto semanal")}
            </Label>
            <Input
              id="weeklyBudget"
              type="number"
              min={5}
              max={250}
              value={value.weeklyBudgetEuros}
              onChange={(event) => onChange({ ...value, weeklyBudgetEuros: Number(event.target.value) || 25 })}
            />
          </div>
        </div>
        <div className="mt-4">
          <Chip active={value.studentMode} onClick={() => onChange({ ...value, studentMode: !value.studentMode })}>
            {text("Optimize for students: affordable, quick and few tools", "Optimizar para estudiante: barato, rápido y con pocos utensilios")}
          </Chip>
        </div>
      </SectionCard>

      <SectionCard title={text("Dietary preferences", "Preferencias alimenticias")} icon={<Leaf className="h-5 w-5" />}>
        <p className="mb-3 text-sm text-muted-foreground">{text("Applied automatically when generating new recipes.", "Se aplican automáticamente al generar nuevas recetas.")}</p>
        <div className="flex flex-wrap gap-2">
          {DIETARY_PRESETS.map((d) => (
            <Chip key={d} active={value.dietPresets.includes(d)} onClick={() => onChange({ ...value, dietPresets: toggle(value.dietPresets, d) })}>
              {localizeDomainLabel(d, language)}
            </Chip>
          ))}
        </div>
      </SectionCard>

      <SectionCard title={text("Intolerances and allergies", "Intolerancias y alergias")} icon={<ShieldAlert className="h-5 w-5" />}>
        <p className="mb-3 text-sm text-muted-foreground">{text("AI will avoid these ingredients in all your recipes.", "La IA evitará estos ingredientes en todas tus recetas.")}</p>
        <div className="flex flex-wrap gap-2">
          {INTOLERANCE_OPTIONS.map((d) => (
            <Chip key={d} active={value.intolerances.includes(d)} onClick={() => onChange({ ...value, intolerances: toggle(value.intolerances, d) })}>
              {localizeDomainLabel(d, language)}
            </Chip>
          ))}
        </div>
      </SectionCard>

      <SectionCard title={text("Tools available in my kitchen", "Utensilios disponibles en mi cocina")} icon={<ChefHat className="h-5 w-5" />}>
        <p className="mb-3 text-sm text-muted-foreground">{text("Recipes will adapt to what you have at home.", "Las recetas se adaptarán a lo que tengas en casa.")}</p>
        <div className="flex flex-wrap gap-2">
          {COMMON_TOOLS.map((t) => (
            <Chip key={t} active={value.tools.includes(t)} onClick={() => onChange({ ...value, tools: toggle(value.tools, t) })}>
              {localizeDomainLabel(t, language)}
            </Chip>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
