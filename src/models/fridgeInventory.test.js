 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { describe, expect, it } from "vitest";
import {
  buildFridgeAvailability,
  formatInventoryForRecipe,
  normalizeFridgeUnit,
  normalizeIngredientName,

} from "./fridgeInventory";

function item(overrides) {
  return {
    id: crypto.randomUUID(),
    userId: crypto.randomUUID(),
    name: "Tomates",
    normalizedName: "tomates",
    quantity: 500,
    unit: "g",
    source: "manual",
    confidence: null,
    createdAt: "2026-07-27T00:00:00.000Z",
    updatedAt: "2026-07-27T00:00:00.000Z",
    ...overrides,
  };
}

describe("fridge inventory domain", () => {
  it("normalizes names and known recipe units", () => {
    expect(normalizeIngredientName("  Tomáte fresco  ")).toBe("tomate");
    expect(normalizeFridgeUnit("gramos")).toBe("g");
    expect(normalizeFridgeUnit("cucharadas")).toBeNull();
  });

  it("matches singular/plural names and converts kg to inventory grams", () => {
    const inventory = [item({ name: "Tomates", normalizedName: "tomates", quantity: 800, unit: "g" })];
    const result = buildFridgeAvailability([
      { name: "Tomate", quantity: 0.5, unit: "kg", substitutions: [], budgetSubstitutions: [] },
    ], inventory);

    expect(result.adjustments).toEqual([{
      itemId: inventory[0].id,
      quantity: 500,
      ingredientName: "Tomate",
    }]);
    expect(result.missingIngredients).toEqual([]);
  });

  it("never consumes more than the available quantity", () => {
    const inventory = [item({ quantity: 120, unit: "g" })];
    const result = buildFridgeAvailability([
      { name: "Tomate", quantity: 300, unit: "g", substitutions: [], budgetSubstitutions: [] },
    ], inventory);

    expect(_optionalChain([result, 'access', _ => _.adjustments, 'access', _2 => _2[0], 'optionalAccess', _3 => _3.quantity])).toBe(120);
  });

  it("does not guess conversions for incompatible units", () => {
    const inventory = [item({ name: "Leche", normalizedName: "leche", quantity: 1, unit: "unit" })];
    const result = buildFridgeAvailability([
      { name: "Leche", quantity: 250, unit: "ml", substitutions: [], budgetSubstitutions: [] },
    ], inventory);

    expect(result.adjustments).toEqual([]);
    expect(result.missingIngredients).toEqual(["Leche"]);
  });

  it("only sends positive inventory items to recipe generation", () => {
    const inventory = [
      item({ name: "Queso", quantity: 250, unit: "g" }),
      item({ name: "Huevos", quantity: 0, unit: "unit" }),
    ];

    expect(formatInventoryForRecipe(inventory)).toEqual(["Queso (250 g)"]);
  });
});
