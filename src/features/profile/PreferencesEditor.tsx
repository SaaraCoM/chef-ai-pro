import { ChefHat, Leaf, ShieldAlert } from "lucide-react";
import { COMMON_TOOLS, DIETARY_PRESETS } from "@/core/constants";
import { SectionCard } from "@/components/SectionCard";
import { KitchenAppliances3D } from "@/components/three/KitchenAppliances3D";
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
        "rounded-full border px-4 py-2 text-sm transition-all",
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

      <SectionCard title="Mi cocina y electrodomésticos" icon={<ChefHat className="h-5 w-5" />}>
        <div className="space-y-4">
          <KitchenAppliances3D
            selectedTools={value.tools}
            onToggleTool={(tool) => onChange({ ...value, tools: toggle(value.tools, tool) })}
          />
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Otros utensilios</p>
            <div className="flex flex-wrap gap-2">
              {COMMON_TOOLS.map((t) => (
                <Chip key={t} active={value.tools.includes(t)} onClick={() => onChange({ ...value, tools: toggle(value.tools, t) })}>
                  {t}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}