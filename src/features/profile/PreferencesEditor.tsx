import { ChefHat, GraduationCap, Leaf, ShieldAlert, WalletCards } from "lucide-react";
import { COMMON_TOOLS, DIETARY_PRESETS } from "@/core/constants";
import { SectionCard } from "@/components/SectionCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { UserPreferences } from "@/models/appUser";

const INTOLERANCE_OPTIONS = [
  "Gluten",
  "Lactosa",
  "Frutos secos",
  "Cacahuetes",
  "Huevo",
  "Soja",
  "Marisco",
  "Pescado",
  "Sésamo",
  "Mostaza",
  "Sulfitos",
  "Apio",
  "Altramuces",
  "Moluscos",
] as const;

interface Props {
  value: UserPreferences;
  onChange: (next: UserPreferences) => void;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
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
  return (
    <div className="space-y-6">
      <SectionCard title="Onboarding de cocina" icon={<GraduationCap className="h-5 w-5" />}>
        <p className="mb-4 text-sm text-muted-foreground">
          Esto ayuda a la IA a explicar tecnicas basicas, evitar errores comunes y ajustar presupuesto.
        </p>
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <p className="mb-2 text-sm font-semibold">Nivel de cocina</p>
            <div className="flex flex-wrap gap-2">
              {[
                ["nivel_cero", "Nivel cero"],
                ["principiante", "Principiante"],
                ["intermedio", "Intermedio"],
              ].map(([id, label]) => (
                <Chip
                  key={id}
                  active={value.cookingLevel === id}
                  onClick={() => onChange({ ...value, cookingLevel: id as UserPreferences["cookingLevel"] })}
                >
                  {label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="weeklyBudget" className="flex items-center gap-2">
              <WalletCards className="h-4 w-4 text-primary" />
              Presupuesto semanal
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
            Optimizar para estudiante: barato, rapido y con pocos utensilios
          </Chip>
        </div>
      </SectionCard>

      <SectionCard title="Preferencias alimenticias" icon={<Leaf className="h-5 w-5" />}>
        <p className="mb-3 text-sm text-muted-foreground">Se aplican automáticamente al generar nuevas recetas.</p>
        <div className="flex flex-wrap gap-2">
          {DIETARY_PRESETS.map((d) => (
            <Chip key={d} active={value.dietPresets.includes(d)} onClick={() => onChange({ ...value, dietPresets: toggle(value.dietPresets, d) })}>
              {d}
            </Chip>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Intolerancias y alergias" icon={<ShieldAlert className="h-5 w-5" />}>
        <p className="mb-3 text-sm text-muted-foreground">La IA evitará estos ingredientes en todas tus recetas.</p>
        <div className="flex flex-wrap gap-2">
          {INTOLERANCE_OPTIONS.map((d) => (
            <Chip key={d} active={value.intolerances.includes(d)} onClick={() => onChange({ ...value, intolerances: toggle(value.intolerances, d) })}>
              {d}
            </Chip>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Utensilios disponibles en mi cocina" icon={<ChefHat className="h-5 w-5" />}>
        <p className="mb-3 text-sm text-muted-foreground">Las recetas se adaptarán a lo que tengas en casa.</p>
        <div className="flex flex-wrap gap-2">
          {COMMON_TOOLS.map((t) => (
            <Chip key={t} active={value.tools.includes(t)} onClick={() => onChange({ ...value, tools: toggle(value.tools, t) })}>
              {t}
            </Chip>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
