import { z } from "zod";
import type { Ingredient } from "@/models/ingredient";

export const fridgeUnitSchema = z.enum(["g", "kg", "ml", "l", "unit"]);
export type FridgeUnit = z.infer<typeof fridgeUnitSchema>;

export const fridgeInventoryItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  normalizedName: z.string().trim().min(1).max(80),
  quantity: z.number().nonnegative().max(1_000_000),
  unit: fridgeUnitSchema,
  source: z.enum(["manual", "camera"]),
  confidence: z.number().min(0).max(1).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const fridgeCandidateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.number().positive().max(1_000_000).default(1),
  unit: fridgeUnitSchema.default("unit"),
  confidence: z.number().min(0).max(1).nullable().default(null),
});

export type FridgeInventoryItem = z.infer<typeof fridgeInventoryItemSchema>;
export type FridgeCandidate = z.infer<typeof fridgeCandidateSchema>;

export interface FridgeConsumptionAdjustment {
  itemId: string;
  quantity: number;
  ingredientName: string;
}

export interface FridgeRecipeAvailability {
  adjustments: FridgeConsumptionAdjustment[];
  missingIngredients: string[];
}

const UNIT_ALIASES: Record<string, FridgeUnit> = {
  g: "g",
  gr: "g",
  gramo: "g",
  gramos: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilo: "kg",
  kilos: "kg",
  kilogram: "kg",
  kilograms: "kg",
  ml: "ml",
  mililitro: "ml",
  mililitros: "ml",
  milliliter: "ml",
  milliliters: "ml",
  l: "l",
  litro: "l",
  litros: "l",
  liter: "l",
  liters: "l",
  unidad: "unit",
  unidades: "unit",
  unit: "unit",
  units: "unit",
  pieza: "unit",
  piezas: "unit",
};

export function normalizeIngredientName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(fresco|fresca|frescos|frescas|picado|picada|troceado|troceada)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeFridgeUnit(value: string): FridgeUnit | null {
  return UNIT_ALIASES[normalizeIngredientName(value)] ?? null;
}

function singularTokens(value: string): string[] {
  return normalizeIngredientName(value)
    .split(" ")
    .filter(Boolean);
}

function tokensMatch(left: string, right: string): boolean {
  return left === right
    || left === `${right}s`
    || right === `${left}s`
    || left === `${right}es`
    || right === `${left}es`;
}

function namesMatch(left: string, right: string): boolean {
  const a = singularTokens(left);
  const b = singularTokens(right);
  if (a.join(" ") === b.join(" ")) return true;
  return a.some((leftToken) =>
    leftToken.length >= 4 && b.some((rightToken) => tokensMatch(leftToken, rightToken)),
  );
}

function convertToInventoryUnit(quantity: number, recipeUnit: FridgeUnit, inventoryUnit: FridgeUnit): number | null {
  if (recipeUnit === inventoryUnit) return quantity;
  if (recipeUnit === "kg" && inventoryUnit === "g") return quantity * 1000;
  if (recipeUnit === "g" && inventoryUnit === "kg") return quantity / 1000;
  if (recipeUnit === "l" && inventoryUnit === "ml") return quantity * 1000;
  if (recipeUnit === "ml" && inventoryUnit === "l") return quantity / 1000;
  return null;
}

export function buildFridgeAvailability(
  ingredients: Ingredient[],
  inventory: FridgeInventoryItem[],
): FridgeRecipeAvailability {
  const adjustments: FridgeConsumptionAdjustment[] = [];
  const missingIngredients: string[] = [];

  for (const ingredient of ingredients) {
    const recipeUnit = normalizeFridgeUnit(ingredient.unit || "unit");
    const candidates = inventory.filter((item) => item.quantity > 0 && namesMatch(ingredient.name, item.name));
    let match: { item: FridgeInventoryItem; quantity: number } | null = null;

    if (recipeUnit) {
      for (const item of candidates) {
        const quantity = convertToInventoryUnit(ingredient.quantity, recipeUnit, item.unit);
        if (quantity !== null) {
          match = { item, quantity: Math.min(item.quantity, Math.max(0, quantity)) };
          break;
        }
      }
    }

    if (match && match.quantity > 0) {
      adjustments.push({
        itemId: match.item.id,
        quantity: Math.round(match.quantity * 1000) / 1000,
        ingredientName: ingredient.name,
      });
    } else {
      missingIngredients.push(ingredient.name);
    }
  }

  return { adjustments, missingIngredients };
}

export function formatInventoryForRecipe(items: FridgeInventoryItem[]): string[] {
  return items
    .filter((item) => item.quantity > 0)
    .map((item) => `${item.name} (${item.quantity} ${item.unit})`);
}
