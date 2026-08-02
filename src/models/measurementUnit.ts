import { z } from "zod";

export const MEASUREMENT_UNIT_VALUES = [
  "grams",
  "us_ounces",
  "imperial_ounces",
  "pounds",
  "cups",
  "tablespoons",
] as const;

export const measurementUnitSchema = z.enum(MEASUREMENT_UNIT_VALUES);

export type MeasurementUnit = z.infer<typeof measurementUnitSchema>;

export const DEFAULT_MEASUREMENT_UNIT: MeasurementUnit = "grams";

export function normalizeMeasurementUnit(value: unknown): MeasurementUnit {
  const parsed = measurementUnitSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_MEASUREMENT_UNIT;
}

export function getMeasurementUnitPrompt(value: unknown): string {
  const unit = normalizeMeasurementUnit(value);
  if (unit === "us_ounces") {
    return "onzas estadounidenses (oz); para volumen, 1 fl oz estadounidense = 29,57 ml";
  }
  if (unit === "imperial_ounces") {
    return "onzas imperiales/europeas (oz); para volumen, 1 fl oz imperial = 28,41 ml";
  }
  if (unit === "pounds") return "libras (lb)";
  if (unit === "cups") return "tazas estadounidenses (cup, 240 ml)";
  if (unit === "tablespoons") return "cucharadas (tbsp, 15 ml)";
  return "gramos (g)";
}
