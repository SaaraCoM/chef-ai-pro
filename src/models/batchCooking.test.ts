import { describe, expect, it } from "vitest";
import { batchCookingConfigSchema, batchCookingPlanSchema, storedBatchCookingPlanSchema } from "./batchCooking";

describe("batch cooking contracts", () => {
  it("defaults to seven days and persists supermarket plus selected recipes", () => {
    const recipeId = "00000000-0000-4000-8000-000000000001";
    const config = batchCookingConfigSchema.parse({ supermarket: "Lidl", selectedRecipeIds: [recipeId] });
    expect(config.days).toBe(7);
    expect(config.supermarket).toBe("Lidl");
    expect(config.selectedRecipeIds).toEqual([recipeId]);
  });

  it("recovers a stored plan with configuration and shopping list", () => {
    const config = batchCookingConfigSchema.parse({ people: 4, supermarket: "Carrefour" });
    const plan = batchCookingPlanSchema.parse({ title: "Plan familiar", shoppingList: [{ name: "Arroz", quantity: 1, unit: "kg", category: "Despensa", estimated: false, alternatives: [] }] });
    const stored = storedBatchCookingPlanSchema.parse({
      id: "00000000-0000-4000-8000-000000000002",
      userId: "00000000-0000-4000-8000-000000000003",
      title: plan.title,
      status: "ready",
      version: 1,
      config,
      plan,
      createdAt: "2026-07-19T10:00:00.000Z",
      updatedAt: "2026-07-19T10:05:00.000Z",
    });
    expect(stored.config.people).toBe(4);
    expect(stored.plan.shoppingList[0].name).toBe("Arroz");
  });
});

