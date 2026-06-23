import {
  AlertTriangle,
  Coffee,
  Cog,
  Droplets,
  Gauge,
  RotateCcw,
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

interface MachineInstructionWidgetProps {
  instructions: MachineInstruction[];
  compact?: boolean;
}

export function MachineInstructionWidget({ instructions, compact = false }: MachineInstructionWidgetProps) {
  if (instructions.length === 0) return null;

  return (
    <div className={cn("grid gap-3", compact ? "grid-cols-1" : "lg:grid-cols-2")}>
      {instructions.map((instruction, index) => (
        instruction.type === "thermomix"
          ? <ThermomixInstructionCard key={`${instruction.type}-${instruction.appliesToStep}-${index}`} instruction={instruction} compact={compact} />
          : <CoffeeInstructionCard key={`${instruction.type}-${instruction.appliesToStep}-${index}`} instruction={instruction} compact={compact} />
      ))}
    </div>
  );
}

function CoffeeInstructionCard({ instruction, compact }: { instruction: Extract<MachineInstruction, { type: "cafetera_universal" }>; compact: boolean }) {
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
        title={data.titulo || "Extraccion de cafe"}
        badge={`Paso ${displayStep(instruction.appliesToStep)}`}
        tone="sky"
      />
      <div className={cn("grid gap-2", compact ? "grid-cols-2" : "sm:grid-cols-3")}>
        <Metric icon={<Coffee className="h-3.5 w-3.5" />} label="Tipo" value={data.tipoExtraccion} tone="sky" />
        <Metric icon={<Scale className="h-3.5 w-3.5" />} label="Cafe" value={data.cafeGramos} tone="sky" />
        <Metric icon={<Gauge className="h-3.5 w-3.5" />} label="Molienda" value={data.molienda} tone="sky" />
        <Metric icon={<Droplets className="h-3.5 w-3.5" />} label="Agua" value={data.aguaMl} tone="sky" />
        <Metric icon={<Sparkles className="h-3.5 w-3.5" />} label="Ratio" value={data.ratio} tone="sky" />
        <Metric icon={<Timer className="h-3.5 w-3.5" />} label="Tiempo" value={data.tiempoExtraccionSegundos} tone="sky" />
        <Metric icon={<Thermometer className="h-3.5 w-3.5" />} label="Temperatura" value={data.temperaturaC} tone="sky" />
        <Metric icon={<Gauge className="h-3.5 w-3.5" />} label="Presion" value={data.presionBar} tone="sky" />
        <Metric icon={<Waves className="h-3.5 w-3.5" />} label="Capsula" value={data.alternativaCapsula} tone="sky" />
      </div>
      <div className="mt-3">
        <DolceGustoWaterBars level={waterLevel} compact={compact} />
      </div>
      <InstructionText label="Resultado esperado" value={data.resultadoEsperado} />
      <InstructionText label="Senales correctas" value={data.senalesCorrectas} />
      <AdjustmentList adjustments={data.ajustes} />
      <Warnings warnings={data.warnings} />
    </article>
  );
}

function ThermomixInstructionCard({ instruction, compact }: { instruction: Extract<MachineInstruction, { type: "thermomix" }>; compact: boolean }) {
  const data = instruction.data;
  return (
    <article className={cn(
      "rounded-2xl border border-emerald-200 bg-emerald-50/90 text-emerald-950 shadow-sm",
      compact ? "p-3" : "p-4",
    )}>
      <InstructionHeader
        icon={<Utensils className="h-5 w-5" />}
        title={data.titulo || "Paso con Thermomix"}
        badge={`Paso ${displayStep(instruction.appliesToStep)}`}
        tone="emerald"
      />
      <div className={cn("grid gap-2", compact ? "grid-cols-2" : "sm:grid-cols-4")}>
        <Metric icon={<Cog className="h-3.5 w-3.5" />} label="Accion" value={data.accion} tone="emerald" />
        <Metric icon={<Timer className="h-3.5 w-3.5" />} label="Tiempo" value={data.tiempo} tone="emerald" />
        <Metric icon={<Thermometer className="h-3.5 w-3.5" />} label="Temp." value={data.temperatura} tone="emerald" />
        <Metric icon={<Gauge className="h-3.5 w-3.5" />} label="Velocidad" value={data.velocidad} tone="emerald" />
        <Metric icon={<RotateCcw className="h-3.5 w-3.5" />} label="Giro inverso" value={data.giroInverso ? "Si" : "No"} tone="emerald" />
        <Metric icon={<Sparkles className="h-3.5 w-3.5" />} label="Mariposa" value={data.mariposa ? "Si" : "No"} tone="emerald" />
        <Metric icon={<Droplets className="h-3.5 w-3.5" />} label="Varoma" value={data.varoma ? "Si" : "No"} tone="emerald" />
        <Metric icon={<Coffee className="h-3.5 w-3.5" />} label="Cubilete" value={data.cubilete} tone="emerald" />
      </div>
      <InstructionText label="Espatula" value={data.espatula} />
      <InstructionText label="Estado esperado" value={data.estadoEsperado} />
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
  const clean = value?.trim() || "Sin indicar";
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
  const rows = [
    ["Sale acido", adjustments.saleAcido],
    ["Sale amargo", adjustments.saleAmargo],
    ["Sale aguado", adjustments.saleAguado],
    ["Sobreextraido", adjustments.sobreextraido],
  ].filter(([, value]) => value?.trim());

  if (rows.length === 0) return null;
  return (
    <div className="mt-3 rounded-xl border border-white/80 bg-white/70 p-3 text-sm">
      <div className="mb-2 font-bold">Ajustes</div>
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
  if (warnings.length === 0) return null;
  return (
    <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <div className="font-bold">Datos pendientes</div>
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
