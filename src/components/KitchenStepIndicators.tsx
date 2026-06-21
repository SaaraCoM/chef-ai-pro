import { Coffee, Cog, Droplets, RotateCcw, Thermometer, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";

interface DolceGustoWaterLevel {
  bars: number;
  label: string;
  confidence: "explicit" | "estimated";
}

function normalizeText(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function stepText(step: RecipeStep): string {
  return `${step.title} ${step.instruction} ${step.text} ${step.visualCue}`.trim();
}

function recipeToolText(recipe: Recipe): string {
  return recipe.tools.map((tool) => tool.name).join(" ");
}

export function stepUsesThermomix(recipe: Recipe, step: RecipeStep): boolean {
  const text = normalizeText(`${stepText(step)} ${recipeToolText(recipe)}`);
  return text.includes("thermomix")
    || text.includes("robot de cocina")
    || text.includes("procesador de alimentos");
}

export function stepUsesDolceGusto(recipe: Recipe, step: RecipeStep): boolean {
  const text = normalizeText(`${stepText(step)} ${recipeToolText(recipe)}`);
  return text.includes("dolce gusto")
    || text.includes("dolcegusto")
    || text.includes("capsula dolce")
    || text.includes("capsula de cafe");
}

export function getDolceGustoWaterLevel(step: RecipeStep): DolceGustoWaterLevel {
  const text = normalizeText(stepText(step));
  const explicitBars = text.match(/\b(?:nivel|barra|barras|raya|rayas)\s*(?:de agua)?\s*(\d)\b/)
    ?? text.match(/\b(\d)\s*(?:barra|barras|raya|rayas)\b/);

  if (explicitBars) {
    return {
      bars: clampBars(Number(explicitBars[1])),
      label: `${clampBars(Number(explicitBars[1]))} barras`,
      confidence: "explicit",
    };
  }

  const milliliters = text.match(/\b(\d{2,3})\s*(?:ml|mililitros)\b/);
  if (milliliters) {
    const ml = Number(milliliters[1]);
    return {
      bars: barsFromMilliliters(ml),
      label: `${ml} ml aprox.`,
      confidence: "explicit",
    };
  }

  return estimateWaterLevel(text);
}

function clampBars(value: number): number {
  if (!Number.isFinite(value)) return 3;
  return Math.min(7, Math.max(1, Math.round(value)));
}

function barsFromMilliliters(ml: number): number {
  if (ml <= 40) return 1;
  if (ml <= 60) return 2;
  if (ml <= 90) return 3;
  if (ml <= 130) return 4;
  if (ml <= 160) return 5;
  if (ml <= 200) return 6;
  return 7;
}

function estimateWaterLevel(text: string): DolceGustoWaterLevel {
  if (text.includes("ristretto")) return { bars: 1, label: "corto", confidence: "estimated" };
  if (text.includes("espresso") || text.includes("expreso")) return { bars: 2, label: "espresso", confidence: "estimated" };
  if (text.includes("lungo")) return { bars: 4, label: "lungo", confidence: "estimated" };
  if (text.includes("americano")) return { bars: 5, label: "americano", confidence: "estimated" };
  if (text.includes("latte") || text.includes("cappuccino") || text.includes("capuchino") || text.includes("flat white")) {
    return { bars: 3, label: "café con leche", confidence: "estimated" };
  }
  return { bars: 3, label: "orientativo", confidence: "estimated" };
}

export function ThermomixStepBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn(
      "inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800",
      compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm font-semibold",
    )}>
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">
        TM
      </span>
      <span>Thermomix</span>
    </div>
  );
}

export function ThermomixStepPanel({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn(
      "rounded-2xl border border-emerald-200 bg-emerald-50/80 text-emerald-950",
      compact ? "p-3" : "mt-3 p-4",
    )}>
      <div className="mb-2 flex items-center gap-2 font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-xs font-black text-white">TM</span>
        Paso con Thermomix
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <div className="flex items-center gap-2"><Cog className="h-4 w-4" /> modo/función</div>
        <div className="flex items-center gap-2"><RotateCcw className="h-4 w-4" /> velocidad/sentido</div>
        <div className="flex items-center gap-2"><Thermometer className="h-4 w-4" /> temperatura/tiempo</div>
      </div>
    </div>
  );
}

export function DolceGustoWaterGraph({ level, compact = false }: { level: DolceGustoWaterLevel; compact?: boolean }) {
  const bars = Array.from({ length: 7 }, (_, index) => index + 1);
  return (
    <div className={cn(
      "rounded-2xl border border-sky-200 bg-sky-50/90 text-sky-950",
      compact ? "p-3" : "mt-3 p-4",
    )}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold">
          <Coffee className="h-4 w-4" />
          Dolce Gusto: nivel de agua
        </div>
        <div className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-sky-800">
          <Droplets className="h-3.5 w-3.5" />
          {level.label}
        </div>
      </div>
      <div className="flex h-16 items-end gap-1.5" aria-label={`Nivel de agua Dolce Gusto: ${level.bars} de 7 barras`}>
        {bars.map((bar) => (
          <div
            key={bar}
            className={cn(
              "w-full rounded-t-md border transition-colors",
              bar <= level.bars ? "border-sky-600 bg-sky-500" : "border-sky-200 bg-white",
            )}
            style={{ height: `${24 + bar * 8}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-sky-800">
        <span>1</span>
        <span className="flex items-center gap-1">
          <Timer className="h-3.5 w-3.5" />
          {level.confidence === "explicit" ? "según la receta" : "estimación doméstica"}
        </span>
        <span>7</span>
      </div>
    </div>
  );
}
