import { z } from "zod";

export const machineInstructionTypeSchema = z.enum(["cafetera_universal", "thermomix"]);

const adjustmentSchema = z.object({
  saleAcido: z.string().default(""),
  saleAmargo: z.string().default(""),
  saleAguado: z.string().default(""),
  sobreextraido: z.string().default(""),
});

const coffeeInstructionDataSchema = z.preprocess((value) => normalizeCoffeeData(asRecord(value)), z.object({
  titulo: z.string().default("Extraccion de cafe"),
  tipoExtraccion: z.string().default("espresso"),
  cafeGramos: z.string().default(""),
  molienda: z.string().default(""),
  aguaMl: z.string().default(""),
  ratio: z.string().default(""),
  tiempoExtraccionSegundos: z.string().default(""),
  temperaturaC: z.string().default(""),
  presionBar: z.string().default(""),
  resultadoEsperado: z.string().default(""),
  senalesCorrectas: z.string().default(""),
  ajustes: adjustmentSchema.default({ saleAcido: "", saleAmargo: "", saleAguado: "", sobreextraido: "" }),
  alternativaCapsula: z.string().default(""),
  warnings: z.array(z.string()).default([]),
}));

const thermomixInstructionDataSchema = z.preprocess((value) => normalizeThermomixData(asRecord(value)), z.object({
  titulo: z.string().default("Paso con Thermomix"),
  accion: z.string().default(""),
  tiempo: z.string().default(""),
  temperatura: z.string().default(""),
  velocidad: z.string().default(""),
  giroInverso: z.boolean().default(false),
  mariposa: z.boolean().default(false),
  varoma: z.boolean().default(false),
  cubilete: z.string().default(""),
  espatula: z.string().default(""),
  estadoEsperado: z.string().default(""),
  warnings: z.array(z.string()).default([]),
}));

export const machineInstructionSchema = z.preprocess((value) => normalizeInstructionEnvelope(asRecord(value)), z.discriminatedUnion("type", [
  z.object({
    type: z.literal("cafetera_universal"),
    appliesToStep: z.number().int().nonnegative().default(0),
    data: coffeeInstructionDataSchema,
  }),
  z.object({
    type: z.literal("thermomix"),
    appliesToStep: z.number().int().nonnegative().default(0),
    data: thermomixInstructionDataSchema,
  }),
]));

export const machineInstructionsSchema = z.preprocess(
  (value) => Array.isArray(value) ? value : [],
  z.array(machineInstructionSchema).default([]),
);

export type MachineInstruction = z.infer<typeof machineInstructionSchema>;
export type CoffeeInstructionData = z.infer<typeof coffeeInstructionDataSchema>;
export type ThermomixInstructionData = z.infer<typeof thermomixInstructionDataSchema>;

export function normalizeMachineInstructions(value: unknown): MachineInstruction[] {
  return machineInstructionsSchema.parse(value);
}

function normalizeInstructionEnvelope(source: Record<string, unknown>): Record<string, unknown> {
  const rawType = stringValue(source.type) || stringValue(source.widget) || stringValue(asRecord(source.data).widget);
  const type = normalizeInstructionType(rawType);
  const dataSource = Object.keys(asRecord(source.data)).length > 0 ? asRecord(source.data) : source;
  return {
    type,
    appliesToStep: numberValue(source.appliesToStep ?? source.applies_to_step, 0),
    data: {
      ...dataSource,
      warnings: [
        ...stringArray(dataSource.warnings),
        ...missingDataWarnings(type, dataSource),
      ],
    },
  };
}

function normalizeCoffeeData(source: Record<string, unknown>): Record<string, unknown> {
  return {
    titulo: stringValue(source.titulo ?? source.title) || "Extraccion de cafe",
    tipoExtraccion: stringValue(source.tipoExtraccion ?? source.tipo_extraccion ?? source.extractionType),
    cafeGramos: stringValue(source.cafeGramos ?? source.cafe_gramos ?? source.coffeeGrams),
    molienda: stringValue(source.molienda ?? source.grind),
    aguaMl: stringValue(source.aguaMl ?? source.agua_ml ?? source.waterMl ?? source.volumenFinalMl),
    ratio: stringValue(source.ratio),
    tiempoExtraccionSegundos: stringValue(source.tiempoExtraccionSegundos ?? source.tiempo_extraccion_segundos ?? source.extractionSeconds),
    temperaturaC: stringValue(source.temperaturaC ?? source.temperatura_c ?? source.temperatureC),
    presionBar: stringValue(source.presionBar ?? source.presion_bar ?? source.pressureBar),
    resultadoEsperado: stringValue(source.resultadoEsperado ?? source.resultado_esperado ?? source.expectedResult),
    senalesCorrectas: stringValue(source.senalesCorrectas ?? source.senales_correctas ?? source.correctSignals),
    ajustes: normalizeAdjustments(asRecord(source.ajustes ?? source.adjustments)),
    alternativaCapsula: stringValue(source.alternativaCapsula ?? source.alternativa_capsula ?? source.capsuleAlternative),
    warnings: stringArray(source.warnings),
  };
}

function normalizeThermomixData(source: Record<string, unknown>): Record<string, unknown> {
  return {
    titulo: stringValue(source.titulo ?? source.title) || "Paso con Thermomix",
    accion: stringValue(source.accion ?? source.action),
    tiempo: stringValue(source.tiempo ?? source.time),
    temperatura: stringValue(source.temperatura ?? source.temperature),
    velocidad: stringValue(source.velocidad ?? source.speed),
    giroInverso: booleanValue(source.giroInverso ?? source.giro_inverso ?? source.reverse),
    mariposa: booleanValue(source.mariposa ?? source.butterfly),
    varoma: booleanValue(source.varoma),
    cubilete: stringValue(source.cubilete ?? source.measuringCup),
    espatula: stringValue(source.espatula ?? source.spatula),
    estadoEsperado: stringValue(source.estadoEsperado ?? source.estado_esperado ?? source.expectedState),
    warnings: stringArray(source.warnings),
  };
}

function normalizeAdjustments(source: Record<string, unknown>): Record<string, string> {
  return {
    saleAcido: stringValue(source.saleAcido ?? source.sale_acido),
    saleAmargo: stringValue(source.saleAmargo ?? source.sale_amargo),
    saleAguado: stringValue(source.saleAguado ?? source.sale_aguado),
    sobreextraido: stringValue(source.sobreextraido ?? source.sobre_extraido ?? source.overextracted),
  };
}

function missingDataWarnings(type: string, data: Record<string, unknown>): string[] {
  const warnings: string[] = [];
  if (type === "cafetera_universal") {
    if (!stringValue(data.tipoExtraccion ?? data.tipo_extraccion)) warnings.push("Falta el tipo de extraccion.");
    if (!stringValue(data.cafeGramos ?? data.cafe_gramos)) warnings.push("Faltan los gramos de cafe.");
    if (!stringValue(data.molienda)) warnings.push("Falta el nivel de molienda.");
    if (!stringValue(data.aguaMl ?? data.agua_ml)) warnings.push("Falta el volumen de agua o taza.");
    if (!stringValue(data.tiempoExtraccionSegundos ?? data.tiempo_extraccion_segundos)) warnings.push("Falta el tiempo de extraccion.");
  }
  if (type === "thermomix") {
    if (!stringValue(data.tiempo)) warnings.push("Falta el tiempo del paso Thermomix.");
    if (!stringValue(data.temperatura)) warnings.push("Falta la temperatura del paso Thermomix.");
    if (!stringValue(data.velocidad)) warnings.push("Falta la velocidad del paso Thermomix.");
  }
  return warnings;
}

function normalizeInstructionType(value: string): "cafetera_universal" | "thermomix" {
  const key = value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "_");
  if (key.includes("thermomix")) return "thermomix";
  return "cafetera_universal";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(stringValue).filter(Boolean);
}

function numberValue(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : fallback;
}

function booleanValue(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.toLowerCase() === "true" || value.toLowerCase() === "si";
  return false;
}
