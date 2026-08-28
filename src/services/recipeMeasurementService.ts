import type { Ingredient } from "@/models/ingredient";
import type { MeasurementUnit } from "@/models/measurementUnit";

type Dimension = "mass" | "volume";
type ParsedUnit = { dimension: Dimension; toBase: number };
type DisplayMeasurement = { quantity: number; unit: string };

const UNIT_ALIASES: Record<string, ParsedUnit> = {
  g: { dimension: "mass", toBase: 1 }, gr: { dimension: "mass", toBase: 1 }, gram: { dimension: "mass", toBase: 1 }, grams: { dimension: "mass", toBase: 1 }, gramo: { dimension: "mass", toBase: 1 }, gramos: { dimension: "mass", toBase: 1 },
  kg: { dimension: "mass", toBase: 1_000 }, kilogram: { dimension: "mass", toBase: 1_000 }, kilograms: { dimension: "mass", toBase: 1_000 }, kilogramo: { dimension: "mass", toBase: 1_000 }, kilogramos: { dimension: "mass", toBase: 1_000 },
  oz: { dimension: "mass", toBase: 28.349523125 }, ounce: { dimension: "mass", toBase: 28.349523125 }, ounces: { dimension: "mass", toBase: 28.349523125 }, onza: { dimension: "mass", toBase: 28.349523125 }, onzas: { dimension: "mass", toBase: 28.349523125 },
  lb: { dimension: "mass", toBase: 453.59237 }, pound: { dimension: "mass", toBase: 453.59237 }, pounds: { dimension: "mass", toBase: 453.59237 }, libra: { dimension: "mass", toBase: 453.59237 }, libras: { dimension: "mass", toBase: 453.59237 },
  ml: { dimension: "volume", toBase: 1 }, milliliter: { dimension: "volume", toBase: 1 }, milliliters: { dimension: "volume", toBase: 1 }, mililitro: { dimension: "volume", toBase: 1 }, mililitros: { dimension: "volume", toBase: 1 },
  cl: { dimension: "volume", toBase: 10 }, dl: { dimension: "volume", toBase: 100 },
  l: { dimension: "volume", toBase: 1_000 }, liter: { dimension: "volume", toBase: 1_000 }, liters: { dimension: "volume", toBase: 1_000 }, litro: { dimension: "volume", toBase: 1_000 }, litros: { dimension: "volume", toBase: 1_000 },
  tsp: { dimension: "volume", toBase: 5 }, teaspoon: { dimension: "volume", toBase: 5 }, teaspoons: { dimension: "volume", toBase: 5 }, cdta: { dimension: "volume", toBase: 5 }, cdtas: { dimension: "volume", toBase: 5 }, cucharadita: { dimension: "volume", toBase: 5 }, cucharaditas: { dimension: "volume", toBase: 5 },
  tbsp: { dimension: "volume", toBase: 15 }, tablespoon: { dimension: "volume", toBase: 15 }, tablespoons: { dimension: "volume", toBase: 15 }, cda: { dimension: "volume", toBase: 15 }, cdas: { dimension: "volume", toBase: 15 }, cucharada: { dimension: "volume", toBase: 15 }, cucharadas: { dimension: "volume", toBase: 15 },
  cup: { dimension: "volume", toBase: 240 }, cups: { dimension: "volume", toBase: 240 }, taza: { dimension: "volume", toBase: 240 }, tazas: { dimension: "volume", toBase: 240 },
  "fl oz": { dimension: "volume", toBase: 29.5735295625 }, "us fl oz": { dimension: "volume", toBase: 29.5735295625 }, "imperial fl oz": { dimension: "volume", toBase: 28.4130625 },
};

const TEXT_UNITS = Object.keys(UNIT_ALIASES).sort((a, b) => b.length - a.length).map((unit) => unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
const MEASUREMENT_PATTERN = new RegExp(`(?<![\\p{L}\\d])((?:\\d+\\s+)?\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)\\s*(${TEXT_UNITS})(?![\\p{L}])`, "giu");

function normalizedUnit(value: string): string { return value.trim().toLowerCase().replace(/\s+/g, " "); }

function parseQuantity(value: string): number {
  const normalized = value.trim().replace(",", ".");
  if (!normalized.includes("/")) return Number(normalized);
  const parts = normalized.split(/\s+/, 2);
  const fractionValue = parts.length === 2 ? parts[1] : parts[0];
  const whole = parts.length === 2 ? Number(parts[0]) : 0;
  const [numerator, denominator] = fractionValue.split("/").map(Number);
  return denominator ? whole + numerator / denominator : Number.NaN;
}

function targetFor(preference: MeasurementUnit, dimension: Dimension): { fromBase: number; unit: string } | null {
  if (preference === "grams") return dimension === "mass" ? { fromBase: 1, unit: "g" } : { fromBase: 1, unit: "ml" };
  if (preference === "us_ounces") return dimension === "mass" ? { fromBase: 1 / 28.349523125, unit: "oz" } : { fromBase: 1 / 29.5735295625, unit: "fl oz" };
  if (preference === "imperial_ounces") return dimension === "mass" ? { fromBase: 1 / 28.349523125, unit: "oz" } : { fromBase: 1 / 28.4130625, unit: "imp fl oz" };
  if (preference === "pounds") return dimension === "mass" ? { fromBase: 1 / 453.59237, unit: "lb" } : null;
  if (preference === "cups") return dimension === "volume" ? { fromBase: 1 / 240, unit: "cup" } : null;
  return dimension === "volume" ? { fromBase: 1 / 15, unit: "tbsp" } : null;
}

function localizedUnit(unit: string, quantity: number, language: string): string {
  if (language !== "es") return unit;
  if (unit === "cup") return quantity === 1 ? "taza" : "tazas";
  if (unit === "tbsp") return quantity === 1 ? "cda" : "cdas";
  return unit;
}

function roundForDisplay(value: number): number { return Number(value.toFixed(Math.abs(value) < 0.1 ? 3 : 2)); }

export function convertMeasurement(quantity: number, unit: string, preference: MeasurementUnit): DisplayMeasurement {
  const source = UNIT_ALIASES[normalizedUnit(unit)];
  if (!source || !Number.isFinite(quantity)) return { quantity, unit };
  const target = targetFor(preference, source.dimension);
  if (!target) return { quantity, unit };
  return { quantity: roundForDisplay(quantity * source.toBase * target.fromBase), unit: target.unit };
}

export function formatMeasurement(quantity: number, unit: string, preference: MeasurementUnit, language: string): string {
  const converted = convertMeasurement(quantity, unit, preference);
  const number = new Intl.NumberFormat(language === "es" ? "es-ES" : "en-US", { maximumFractionDigits: Math.abs(converted.quantity) < 0.1 ? 3 : 2 }).format(converted.quantity);
  return `${number} ${localizedUnit(converted.unit, converted.quantity, language)}`.trim();
}

export function formatIngredientMeasurement(ingredient: Ingredient, preference: MeasurementUnit, language: string): string {
  if (!ingredient.quantity) return ingredient.unit.trim();
  return formatMeasurement(ingredient.quantity, ingredient.unit, preference, language);
}

export function formatMeasurementText(value: string, preference: MeasurementUnit, language: string, quantityScale = 1): string {
  const safeScale = Number.isFinite(quantityScale) && quantityScale > 0 ? quantityScale : 1;
  return value.replace(MEASUREMENT_PATTERN, (match, rawQuantity: string, rawUnit: string) => {
    const quantity = parseQuantity(rawQuantity);
    return Number.isFinite(quantity) ? formatMeasurement(quantity * safeScale, rawUnit, preference, language) : match;
  });
}

export function inferMeasurementUnit(ingredients: Ingredient[]): MeasurementUnit {
  const units = ingredients.map((ingredient) => normalizedUnit(ingredient.unit));
  if (units.some((unit) => ["lb", "pound", "pounds", "libra", "libras"].includes(unit))) return "pounds";
  if (units.some((unit) => ["cup", "cups", "taza", "tazas"].includes(unit))) return "cups";
  if (units.some((unit) => ["tbsp", "tablespoon", "tablespoons", "cda", "cdas", "cucharada", "cucharadas"].includes(unit))) return "tablespoons";
  if (units.some((unit) => ["oz", "ounce", "ounces", "onza", "onzas", "fl oz", "us fl oz"].includes(unit))) return "us_ounces";
  return "grams";
}
