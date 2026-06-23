import type { ReactNode } from "react";
import {
  Coffee,
  Cog,
  Droplets,
  Flame,
  Gauge,
  RotateCcw,
  Scale,
  Sparkles,
  Thermometer,
  Timer,
  Utensils,
  Wheat,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";

export interface DolceGustoWaterLevel {
  bars: number;
  label: string;
  milliliters: number;
  volumeLabel: string;
  confidence: "explicit" | "estimated";
}

const DOLCE_GUSTO_LEVELS = [
  { bars: 1, milliliters: 35, examples: "Ristretto, Espresso" },
  { bars: 2, milliliters: 50, examples: "Espresso intenso" },
  { bars: 3, milliliters: 80, examples: "Cortado, Lungo" },
  { bars: 4, milliliters: 120, examples: "Cafe lungo, Americano" },
  { bars: 5, milliliters: 150, examples: "Cafe con leche" },
  { bars: 6, milliliters: 180, examples: "Grande intenso" },
  { bars: 7, milliliters: 200, examples: "Cappuccino, Latte, Chocolate" },
] as const;

interface CoffeeMachineSettings {
  grams: string;
  grind: string;
  brewTime: string;
  format: string;
}

interface ThermomixSettings {
  mode: string;
  speed: string;
  temperature: string;
  time: string;
  reverse: boolean;
  butterfly: boolean;
  icon: "blend" | "cook" | "knead" | "scale" | "steam" | "turbo" | "generic";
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
  const text = normalizeText(stepText(step));
  const tools = normalizeText(recipeToolText(recipe));
  const recipeHasThermomix = tools.includes("thermomix")
    || tools.includes("robot de cocina")
    || tools.includes("procesador de alimentos");

  if (text.includes("thermomix") || text.includes("robot de cocina") || text.includes("procesador de alimentos")) {
    return true;
  }

  return recipeHasThermomix && (
    text.includes("velocidad")
    || text.includes("temperatura varoma")
    || text.includes("varoma")
    || text.includes("sentido inverso")
    || text.includes("giro inverso")
    || text.includes("mariposa")
  );
}

export function stepUsesDolceGusto(recipe: Recipe, step: RecipeStep): boolean {
  const text = normalizeText(stepText(step));
  const tools = normalizeText(recipeToolText(recipe));
  const recipeHasDolceGusto = tools.includes("dolce gusto")
    || tools.includes("dolcegusto")
    || tools.includes("nespresso")
    || tools.includes("cafetera de capsulas")
    || tools.includes("capsula");
  const recipeHasEspresso = tools.includes("maquina espresso")
    || tools.includes("cafetera espresso")
    || tools.includes("espresso");
  const recipeHasUniversalCoffeeMaker = tools.includes("cafetera universal") || (recipeHasDolceGusto && recipeHasEspresso);

  if (text.includes("dolce gusto")
    || text.includes("dolcegusto")
    || text.includes("nespresso")
    || text.includes("capsula dolce")
    || text.includes("capsula de cafe")
    || text.includes("cafetera de capsulas")) {
    return true;
  }

  return recipeHasUniversalCoffeeMaker && (
    text.includes("espresso")
    || text.includes("expreso")
    || text.includes("cafe")
    || text.includes("molienda")
    || text.includes("molido")
    || text.includes("gramos de cafe")
    || text.includes("barras")
    || text.includes("nivel de agua")
  );
}

export function getThermomixSettings(step: RecipeStep): ThermomixSettings {
  const originalText = stepText(step);
  const text = normalizeText(originalText);
  const mode = readThermomixMode(originalText, text);
  const speed = readThermomixSpeed(originalText);
  const temperature = readThermomixTemperature(originalText, text);
  const time = readThermomixTime(originalText);
  const reverse = text.includes("sentido inverso") || text.includes("giro inverso");
  const butterfly = text.includes("mariposa");

  return {
    mode,
    speed,
    temperature,
    time,
    reverse,
    butterfly,
    icon: inferThermomixIcon(text, mode),
  };
}

export function getDolceGustoWaterLevel(step: RecipeStep): DolceGustoWaterLevel {
  return getDolceGustoWaterLevelFromText(stepText(step));
}

export function getDolceGustoWaterLevelFromText(value: string): DolceGustoWaterLevel {
  const text = normalizeText(value);
  const explicitBars = text.match(/\b(?:nivel|barra|barras|barrita|barritas|raya|rayas|rayita|rayitas)\s*(?:de agua)?\s*(\d)\b/)
    ?? text.match(/\b(\d)\s*(?:barra|barras|barrita|barritas|raya|rayas|rayita|rayitas)\b/);

  if (explicitBars) {
    return waterLevelFromBars(Number(explicitBars[1]), "explicit");
  }

  const milliliters = text.match(/\b(\d{2,3})\s*(?:ml|mililitros)\b/);
  if (milliliters) {
    const ml = Number(milliliters[1]);
    return waterLevelFromMilliliters(ml, "explicit");
  }

  return estimateWaterLevel(text);
}

export function getCoffeeMachineSettings(step: RecipeStep): CoffeeMachineSettings {
  const originalText = stepText(step);
  const text = normalizeText(originalText);
  return {
    grams: readCoffeeGrams(originalText),
    grind: readCoffeeGrind(originalText, text),
    brewTime: readCoffeeBrewTime(originalText),
    format: readCoffeeFormat(text),
  };
}

function readThermomixMode(originalText: string, text: string): string {
  const explicitMode = originalText.match(/\b(?:modo|funcion|función)\s+([a-záéíóúüñ\s-]{3,22})/i);
  if (explicitMode) return cleanMetricValue(explicitMode[1]);
  if (text.includes("amas")) return "Amasar";
  if (text.includes("trocea") || text.includes("pica")) return "Trocear";
  if (text.includes("tritura") || text.includes("bate") || text.includes("mezcla")) return "Triturar";
  if (text.includes("sofrie") || text.includes("cocina") || text.includes("calienta")) return "Cocinar";
  if (text.includes("vapor") || text.includes("varoma")) return "Varoma";
  if (text.includes("pesa")) return "Bascula";
  if (text.includes("turbo")) return "Turbo";
  return "Funcion";
}

function readCoffeeGrams(originalText: string): string {
  const grams = originalText.match(/\b(\d+(?:[.,]\d+)?)\s*(?:g|gramos?)\s*(?:de\s*)?(?:cafe|café|cafe molido|café molido)?\b/i);
  return grams ? `${grams[1].replace(",", ".")} g` : "Segun capsula";
}

function readCoffeeGrind(originalText: string, text: string): string {
  const explicit = originalText.match(/\bmolienda\s+(fina|media|gruesa|medio-fina|media-fina|fina-media)\b/i)
    ?? originalText.match(/\bmolido\s+(fino|medio|grueso|medio-fino|media-fina|fina-media)\b/i);
  if (explicit) return cleanMetricValue(explicit[1]);
  if (text.includes("capsula") || text.includes("nespresso") || text.includes("dolce gusto")) return "Capsula";
  if (text.includes("espresso") || text.includes("expreso")) return "Fina";
  return "Media";
}

function readCoffeeBrewTime(originalText: string): string {
  const extraction = originalText.match(/\b(\d+(?:[.,]\d+)?)\s*(segundos?|seg|s)\s*(?:de\s*)?(?:extraccion|extracción)\b/i)
    ?? originalText.match(/\bextrae\s*(?:durante\s*)?(\d+(?:[.,]\d+)?)\s*(segundos?|seg|s)\b/i);
  return extraction ? cleanMetricValue(`${extraction[1]} ${extraction[2]}`) : "A gusto";
}

function readCoffeeFormat(text: string): string {
  if (text.includes("nespresso")) return "Nespresso";
  if (text.includes("capsula")) return "Capsula";
  if (text.includes("molido") || text.includes("molienda")) return "Cafe molido";
  return "Universal";
}

function readThermomixSpeed(originalText: string): string {
  const speed = originalText.match(/\bvelocidad\s*([0-9]+(?:[.,][0-9]+)?|espiga|cuchara|progresiva\s*[0-9\s-]+)/i);
  return speed ? cleanMetricValue(speed[1]) : "Sin indicar";
}

function readThermomixTemperature(originalText: string, text: string): string {
  if (text.includes("varoma")) return "Varoma";
  const temperature = originalText.match(/\b(\d{2,3})\s*(?:º|°)?\s*c\b/i);
  return temperature ? `${temperature[1]} C` : "Sin calor";
}

function readThermomixTime(originalText: string): string {
  const time = originalText.match(/\b(\d+(?:[.,]\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h)\b/i);
  return time ? cleanMetricValue(`${time[1]} ${time[2]}`) : "A criterio";
}

function cleanMetricValue(value: string): string {
  const compact = value.replace(/[.,;:]+$/g, "").replace(/\s+/g, " ").trim();
  if (!compact) return "Sin indicar";
  return compact.charAt(0).toUpperCase() + compact.slice(1);
}

function inferThermomixIcon(text: string, mode: string): ThermomixSettings["icon"] {
  const normalizedMode = normalizeText(mode);
  if (text.includes("turbo") || normalizedMode.includes("turbo")) return "turbo";
  if (text.includes("amas") || normalizedMode.includes("amas")) return "knead";
  if (text.includes("varoma") || text.includes("vapor") || normalizedMode.includes("varoma")) return "steam";
  if (text.includes("pesa") || normalizedMode.includes("bascula")) return "scale";
  if (text.includes("sofrie") || text.includes("cocina") || text.includes("calienta")) return "cook";
  if (text.includes("tritura") || text.includes("bate") || text.includes("mezcla") || text.includes("pica")) return "blend";
  return "generic";
}

function clampBars(value: number): number {
  if (!Number.isFinite(value)) return 3;
  return Math.min(7, Math.max(1, Math.round(value)));
}

function waterLevelFromBars(value: number, confidence: DolceGustoWaterLevel["confidence"]): DolceGustoWaterLevel {
  const bars = clampBars(value);
  const level = DOLCE_GUSTO_LEVELS[bars - 1];
  return {
    bars,
    label: `${bars} ${bars === 1 ? "rayita" : "rayitas"}`,
    milliliters: level.milliliters,
    volumeLabel: `${level.milliliters} ml aprox.`,
    confidence,
  };
}

function waterLevelFromMilliliters(ml: number, confidence: DolceGustoWaterLevel["confidence"]): DolceGustoWaterLevel {
  const bars = barsFromMilliliters(ml);
  return {
    ...waterLevelFromBars(bars, confidence),
    volumeLabel: `${ml} ml`,
  };
}

function barsFromMilliliters(ml: number): number {
  if (!Number.isFinite(ml) || ml <= 0) return 3;
  if (ml >= 200) return 7;

  let closest = DOLCE_GUSTO_LEVELS[0];
  for (const level of DOLCE_GUSTO_LEVELS) {
    const currentDiff = Math.abs(level.milliliters - ml);
    const closestDiff = Math.abs(closest.milliliters - ml);
    if (currentDiff < closestDiff) closest = level;
  }
  return closest.bars;
}

function estimateWaterLevel(text: string): DolceGustoWaterLevel {
  if (text.includes("cappuccino")
    || text.includes("capuchino")
    || text.includes("latte")
    || text.includes("macchiato")
    || text.includes("flat white")
    || text.includes("chocolate")) {
    return waterLevelFromBars(7, "estimated");
  }
  if (text.includes("grande intenso")) return waterLevelFromBars(6, "estimated");
  if (text.includes("cafe con leche") || text.includes("cafe leche") || text.includes("con leche")) {
    return waterLevelFromBars(5, "estimated");
  }
  if (text.includes("americano") || text.includes("cafe lungo")) return waterLevelFromBars(4, "estimated");
  if (text.includes("cortado") || text.includes("lungo")) return waterLevelFromBars(3, "estimated");
  if (text.includes("intenso")) return waterLevelFromBars(2, "estimated");
  if (text.includes("ristretto") || text.includes("espresso") || text.includes("expreso")) return waterLevelFromBars(1, "estimated");
  return waterLevelFromBars(3, "estimated");
}

function ThermomixModeIcon({ icon }: { icon: ThermomixSettings["icon"] }) {
  const className = "h-5 w-5";
  if (icon === "blend") return <Sparkles className={className} />;
  if (icon === "cook") return <Flame className={className} />;
  if (icon === "knead") return <Wheat className={className} />;
  if (icon === "scale") return <Scale className={className} />;
  if (icon === "steam") return <Droplets className={className} />;
  if (icon === "turbo") return <Zap className={className} />;
  return <Utensils className={className} />;
}

function MachineMetric({
  icon,
  label,
  value,
  tone = "emerald",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone?: "emerald" | "sky";
}) {
  return (
    <div className={cn(
      "min-w-0 rounded-xl bg-white/85 p-3 shadow-sm",
      tone === "emerald" ? "border border-emerald-200" : "border border-sky-200",
    )}>
      <div className={cn(
        "mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide",
        tone === "emerald" ? "text-emerald-700" : "text-sky-700",
      )}>
        {icon}
        <span>{label}</span>
      </div>
      <div className={cn("truncate text-sm font-black", tone === "emerald" ? "text-emerald-950" : "text-sky-950")} title={value}>
        {value}
      </div>
    </div>
  );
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

export function ThermomixStepPanel({ step, compact = false }: { step: RecipeStep; compact?: boolean }) {
  const settings = getThermomixSettings(step);

  return (
    <div className={cn(
      "overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-emerald-100/70 text-emerald-950 shadow-sm",
      compact ? "p-3" : "mt-3 p-4",
    )}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-white shadow-sm">
            <ThermomixModeIcon icon={settings.icon} />
          </span>
          <span>Paso con Thermomix</span>
        </div>
        <div className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-black text-emerald-800">
          {settings.mode}
        </div>
      </div>
      <div className={cn("grid gap-2", compact ? "grid-cols-2" : "sm:grid-cols-4")}>
        <MachineMetric icon={<Cog className="h-3.5 w-3.5" />} label="Modo" value={settings.mode} />
        <MachineMetric icon={<Gauge className="h-3.5 w-3.5" />} label="Velocidad" value={settings.speed} />
        <MachineMetric icon={<Thermometer className="h-3.5 w-3.5" />} label="Temperatura" value={settings.temperature} />
        <MachineMetric icon={<Timer className="h-3.5 w-3.5" />} label="Tiempo" value={settings.time} />
      </div>
      {(settings.reverse || settings.butterfly) ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {settings.reverse ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white">
              <RotateCcw className="h-3.5 w-3.5" />
              Sentido inverso
            </span>
          ) : null}
          {settings.butterfly ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
              <Sparkles className="h-3.5 w-3.5" />
              Mariposa
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function DolceGustoWaterGraph({
  level,
  step,
  compact = false,
}: {
  level: DolceGustoWaterLevel;
  step?: RecipeStep;
  compact?: boolean;
}) {
  const coffee = step ? getCoffeeMachineSettings(step) : null;

  return (
    <div className={cn(
      "rounded-2xl border border-sky-200 bg-sky-50/90 text-sky-950",
      compact ? "p-3" : "mt-3 p-4",
    )}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold">
          <Coffee className="h-4 w-4" />
          Cafetera universal: cafe y agua
        </div>
        <div className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-sky-800">
          <Droplets className="h-3.5 w-3.5" />
          {level.label}
        </div>
      </div>
      {coffee ? (
        <div className={cn("mb-3 grid gap-2", compact ? "grid-cols-2" : "sm:grid-cols-4")}>
          <MachineMetric tone="sky" icon={<Coffee className="h-3.5 w-3.5" />} label="Cafe" value={coffee.grams} />
          <MachineMetric tone="sky" icon={<Gauge className="h-3.5 w-3.5" />} label="Molienda" value={coffee.grind} />
          <MachineMetric tone="sky" icon={<Timer className="h-3.5 w-3.5" />} label="Extraccion" value={coffee.brewTime} />
          <MachineMetric tone="sky" icon={<Sparkles className="h-3.5 w-3.5" />} label="Formato" value={coffee.format} />
        </div>
      ) : null}
      <DolceGustoWaterBars level={level} compact={compact} />
    </div>
  );
}

export function DolceGustoWaterBars({ level, compact = false }: { level: DolceGustoWaterLevel; compact?: boolean }) {
  const bars = Array.from({ length: 7 }, (_, index) => index + 1);
  const activeColor = "#0284c7";
  const inactiveColor = "#e0f2fe";
  const borderColor = "#7dd3fc";

  return (
    <div className={cn("rounded-xl border border-sky-200 bg-white/80", compact ? "p-3" : "p-4")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-black text-sky-950">Nivel Dolce Gusto</div>
          <div className="text-xs font-semibold text-sky-800">
            {level.confidence === "explicit" ? "Indicado por receta" : "Equivalencia aproximada"}
          </div>
        </div>
        <div className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-sm font-black text-sky-900">
          {level.label} · {level.volumeLabel}
        </div>
      </div>
      <svg
        viewBox="0 0 188 86"
        className="h-20 w-full"
        role="img"
        aria-label={`Nivel de agua Dolce Gusto: ${level.label}, ${level.volumeLabel}`}
      >
        <title>{`Nivel de agua Dolce Gusto: ${level.label}, ${level.volumeLabel}`}</title>
        <line x1="8" y1="76" x2="180" y2="76" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
        {bars.map((bar) => {
          const height = 18 + bar * 7;
          const x = 10 + (bar - 1) * 25;
          const y = 76 - height;
          const active = bar <= level.bars;
          return (
            <g key={bar}>
              <rect
                x={x}
                y={y}
                width="14"
                height={height}
                rx="6"
                fill={active ? activeColor : inactiveColor}
                stroke={active ? activeColor : borderColor}
                strokeWidth="2"
              />
              <text
                x={x + 7}
                y="84"
                textAnchor="middle"
                fontSize="8"
                fontWeight="700"
                fill={active ? "#075985" : "#7dd3fc"}
              >
                {bar}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-semibold text-sky-800">
        <span>1 rayita = 35 ml</span>
        <span className="text-right">7 rayitas = 200 ml o mas</span>
      </div>
    </div>
  );
}
