import {
  AlertTriangle,
  Coffee,
  Cog,
  Droplets,
  Gauge,
  Scale,
  Sparkles,
  Thermometer,
  Timer,
  Utensils,
  Waves,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { MachineInstruction } from "@/models/machineInstruction";
import { DolceGustoWaterBars, getDolceGustoWaterLevelFromText } from "./KitchenStepIndicators";
import { useTranslation } from "@/i18n/LanguageProvider";
import type { MeasurementUnit } from "@/models/measurementUnit";
import { formatMeasurementText } from "@/services/recipeMeasurementService";

interface MachineInstructionWidgetProps {
  instructions: MachineInstruction[];
  compact?: boolean;
  measurementUnit?: MeasurementUnit;
}

export function MachineInstructionWidget({ instructions, compact = false, measurementUnit = "grams" }: MachineInstructionWidgetProps) {
  if (instructions.length === 0) return null;

  return (
    <div className={cn("grid gap-3", compact ? "grid-cols-1" : "lg:grid-cols-2")}>
      {instructions.map((instruction, index) => (
        instruction.type === "thermomix"
          ? <ThermomixInstructionCard key={`${instruction.type}-${instruction.appliesToStep}-${index}`} instruction={instruction} compact={compact} measurementUnit={measurementUnit} />
          : <CoffeeInstructionCard key={`${instruction.type}-${instruction.appliesToStep}-${index}`} instruction={instruction} compact={compact} measurementUnit={measurementUnit} />
      ))}
    </div>
  );
}

function CoffeeInstructionCard({ instruction, compact, measurementUnit }: { instruction: Extract<MachineInstruction, { type: "cafetera_universal" }>; compact: boolean; measurementUnit: MeasurementUnit }) {
  const { text, language } = useTranslation();
  const data = instruction.data;
  const waterLevel = getDolceGustoWaterLevelFromText([
    data.tipoExtraccion,
    data.aguaMl,
    data.ratio,
    data.resultadoEsperado,
    data.senalesCorrectas,
    data.alternativaCapsula,
  ].join(" "));
  return (
    <article className={cn(
      "rounded-2xl border border-sky-200 bg-sky-50/90 text-sky-950 shadow-sm",
      compact ? "p-3" : "p-4",
    )}>
      <InstructionHeader
        icon={<Coffee className="h-5 w-5" />}
        title={data.titulo || text("Coffee extraction", "Extracción de café")}
        badge={`${text("Step", "Paso")} ${displayStep(instruction.appliesToStep)}`}
        tone="sky"
      />
      <div className={cn("grid gap-2", compact ? "grid-cols-2" : "sm:grid-cols-3")}>
        <Metric icon={<Coffee className="h-3.5 w-3.5" />} label={text("Type", "Tipo")} value={data.tipoExtraccion} tone="sky" />
        <Metric icon={<Scale className="h-3.5 w-3.5" />} label={text("Coffee", "Café")} value={formatMachineMeasurement(data.cafeGramos, "g", measurementUnit, language)} tone="sky" />
        <Metric icon={<Gauge className="h-3.5 w-3.5" />} label={text("Grind", "Molienda")} value={data.molienda} tone="sky" />
        <Metric icon={<Droplets className="h-3.5 w-3.5" />} label={text("Water", "Agua")} value={formatMachineMeasurement(data.aguaMl, "ml", measurementUnit, language)} tone="sky" />
        <Metric icon={<Sparkles className="h-3.5 w-3.5" />} label="Ratio" value={data.ratio} tone="sky" />
        <Metric icon={<Timer className="h-3.5 w-3.5" />} label={text("Time", "Tiempo")} value={data.tiempoExtraccionSegundos} tone="sky" />
        <Metric icon={<Thermometer className="h-3.5 w-3.5" />} label={text("Temperature", "Temperatura")} value={data.temperaturaC} tone="sky" />
        <Metric icon={<Gauge className="h-3.5 w-3.5" />} label={text("Pressure", "Presión")} value={data.presionBar} tone="sky" />
        <Metric icon={<Waves className="h-3.5 w-3.5" />} label={text("Capsule", "Cápsula")} value={data.alternativaCapsula} tone="sky" />
      </div>
      <div className="mt-3">
        <DolceGustoWaterBars level={waterLevel} compact={compact} />
      </div>
      <InstructionText label={text("Expected result", "Resultado esperado")} value={data.resultadoEsperado} />
      <InstructionText label={text("Correct signs", "Señales correctas")} value={data.senalesCorrectas} />
      <AdjustmentList adjustments={data.ajustes} />
      <Warnings warnings={data.warnings} />
    </article>
  );
}

function ThermomixInstructionCard({ instruction, compact, measurementUnit }: { instruction: Extract<MachineInstruction, { type: "thermomix" }>; compact: boolean; measurementUnit: MeasurementUnit }) {
  const { text, language } = useTranslation();
  const data = instruction.data;
  const mode = formatMeasurementText(data.accion?.trim() || data.titulo?.trim() || text("Not specified", "Sin indicar"), measurementUnit, language);
  return (
    <article className={cn(
      "rounded-2xl border border-[#d9e8de] bg-[#f4faf6] text-[#123f32] shadow-sm",
      compact ? "p-3" : "p-4",
    )}>
      <InstructionHeader
        icon={<Utensils className="h-5 w-5" />}
        title={data.titulo || text("Thermomix step", "Paso con Thermomix")}
        badge={`${text("Step", "Paso")} ${displayStep(instruction.appliesToStep)}`}
        tone="emerald"
      />
      <div className={cn("grid gap-2", compact ? "grid-cols-1 sm:grid-cols-3" : "sm:grid-cols-3")}>
        <Metric icon={<Thermometer className="h-3.5 w-3.5" />} label={text("Temperature", "Temperatura")} value={data.temperatura} tone="emerald" />
        <Metric icon={<Cog className="h-3.5 w-3.5" />} label={text("Mode", "Modo")} value={mode} tone="emerald" />
        <Metric icon={<Gauge className="h-3.5 w-3.5" />} label={text("Speed", "Velocidad")} value={data.velocidad} tone="emerald" />
      </div>
      <Warnings warnings={data.warnings} />
    </article>
  );
}

function InstructionHeader({
  icon,
  title,
  badge,
  tone,
}: {
  icon: ReactNode;
  title: string;
  badge: string;
  tone: "sky" | "emerald";
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-bold">
        <span className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full text-white shadow-sm",
          tone === "sky" ? "bg-sky-700" : "bg-emerald-700",
        )}>
          {icon}
        </span>
        <span>{title}</span>
      </div>
      <span className={cn(
        "rounded-full border bg-white px-3 py-1 text-xs font-black",
        tone === "sky" ? "border-sky-200 text-sky-800" : "border-emerald-200 text-emerald-800",
      )}>
        {badge}
      </span>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: "sky" | "emerald";
}) {
  const { text } = useTranslation();
  const clean = value?.trim() || text("Not specified", "Sin indicar");
  return (
    <div className={cn(
      "min-w-0 rounded-xl bg-white/85 p-3 shadow-sm",
      tone === "sky" ? "border border-sky-200" : "border border-emerald-200",
    )}>
      <div className={cn(
        "mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide",
        tone === "sky" ? "text-sky-700" : "text-emerald-700",
      )}>
        {icon}
        <span>{label}</span>
      </div>
      <div className={cn("truncate text-sm font-black", tone === "sky" ? "text-sky-950" : "text-emerald-950")} title={clean}>
        {clean}
      </div>
    </div>
  );
}

function InstructionText({ label, value }: { label: string; value: string }) {
  if (!value?.trim()) return null;
  return (
    <p className="mt-3 text-sm leading-6">
      <span className="font-bold">{label}:</span> {value}
    </p>
  );
}

function AdjustmentList({ adjustments }: { adjustments: Extract<MachineInstruction, { type: "cafetera_universal" }>["data"]["ajustes"] }) {
  const { language, text } = useTranslation();
  const rows = [
    [language === "es" ? "Sale ácido" : "Tastes sour", adjustments.saleAcido],
    [language === "es" ? "Sale amargo" : "Tastes bitter", adjustments.saleAmargo],
    [language === "es" ? "Sale aguado" : "Tastes watery", adjustments.saleAguado],
    [language === "es" ? "Sobreextraído" : "Over-extracted", adjustments.sobreextraido],
  ].filter(([, value]) => value?.trim());

  if (rows.length === 0) return null;
  return (
    <div className="mt-3 rounded-xl border border-white/80 bg-white/70 p-3 text-sm">
      <div className="mb-2 font-bold">{text("Adjustments", "Ajustes")}</div>
      <ul className="space-y-1">
        {rows.map(([label, value]) => (
          <li key={label}>
            <span className="font-semibold">{label}:</span> {value}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Warnings({ warnings }: { warnings: string[] }) {
  const { text } = useTranslation();
  if (warnings.length === 0) return null;
  return (
    <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <div className="font-bold">{text("Missing data", "Datos pendientes")}</div>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      </div>
    </div>
  );
}

function displayStep(value: number): number {
  return value > 0 ? value : 1;
}

function formatMachineMeasurement(value: string, fallbackUnit: string, measurementUnit: MeasurementUnit, language: string): string {
  const clean = value.trim();
  if (!clean) return clean;
  const explicit = /^\d+(?:[.,]\d+)?$/.test(clean) ? `${clean} ${fallbackUnit}` : clean;
  return formatMeasurementText(explicit, measurementUnit, language);
}
