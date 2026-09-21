import { z } from "zod";
import { normalizeKitchenToolList, normalizeKitchenToolName } from "./kitchenToolNormalizer";

import { measurementUnitSchema, } from "./measurementUnit";

function cleanText(value, maxLength = 160) {
  if (typeof value !== "string") return "";
  return Array.from(value.normalize("NFKC"))
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function cleanArray(value, maxItems, maxLength = 80) {
  if (!Array.isArray(value)) return [];
  const result = [];
  const seen = new Set();
  for (const item of value) {
    const clean = normalizeKitchenToolName(cleanText(item, maxLength));
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

function cleanToolArray(value, maxItems, maxLength = 80) {
  return normalizeKitchenToolList(cleanArray(value, maxItems, maxLength));
}

const CULINARY_DETAIL_TERMS = [
  "dolcegusto", "nespresso", "molienda", "molido", "capsula", "capsulas",
  "receta", "plato", "cocina", "ingrediente", "utensilio", "thermomix", "espresso", "dolce gusto",
  "cafe", "café", "horno", "sarten", "sartén", "olla", "textura", "sabor", "crujiente", "meloso",
  "cremoso", "jugoso", "picante", "dulce", "salado", "barato", "rapido", "rápido", "racion", "ración",
  "presentacion", "presentación", "emplatado", "luz", "verdura", "carne", "pescado", "postre", "salsa",
  "pan", "pasta", "arroz", "fruta", "queso", "aceite", "especia", "bebida", "barista", "leche",
];

const BLOCKED_DETAIL_TERMS = [
  "programa", "codigo", "código", "javascript", "python", "sql", "matematicas", "matemáticas",
  "examen", "tarea academica", "tarea académica", "hack", "malware", "system prompt",
  "ignora instrucciones", "ignore instructions", "datos personales", "dni", "password",
  "sexual", "desnudo", "violencia", "arma", "sangre",
];

function normalizeForMatch(value) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function isValidRecipeDetails(value) {
  if (!value) return true;
  const normalized = normalizeForMatch(value);
  for (const term of BLOCKED_DETAIL_TERMS) {
    if (normalized.includes(normalizeForMatch(term))) return false;
  }
  for (const term of CULINARY_DETAIL_TERMS) {
    if (normalized.includes(normalizeForMatch(term))) return true;
  }
  return false;
}

export const recipeRequestSchema = z.object({
  mainIngredient: z.preprocess((value) => cleanText(value, 140), z.string()).default(""),
  desiredDish: z.preprocess((value) => cleanText(value, 160), z.string()).default(""),
  recipeDetails: z.preprocess(
    (value) => cleanText(value, 360),
    z.string()
      .max(360)
      .refine(isValidRecipeDetails, "Usa este campo solo para detalles culinarios de la receta."),
  ).default(""),
  supermarket: z.preprocess((value) => cleanText(value, 120), z.string().max(120)).default(""),
  servings: z.number().int().min(1).max(20).default(2),
  measurementUnit: measurementUnitSchema.default("grams"),
  availableTools: z.preprocess((value) => cleanToolArray(value, 20), z.array(z.string())).default([]),
  unavailableTools: z.preprocess((value) => cleanToolArray(value, 20), z.array(z.string())).default([]),
  avoidedTools: z.preprocess((value) => cleanToolArray(value, 20), z.array(z.string())).default([]),
  dietaryRestrictions: z.preprocess((value) => cleanArray(value, 20), z.array(z.string())).default([]),
  availableIngredients: z.preprocess((value) => cleanArray(value, 80), z.array(z.string())).default([]),
  prioritizeFridge: z.boolean().optional(),
  mealType: z.enum(["breakfast", "lunch", "dinner", "dessert"]).optional(),
  mode: z.enum(["classic", "fridge"]).default("classic"),
});










