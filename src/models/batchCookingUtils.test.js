import { describe, expect, it } from "vitest";
import { batchCookingPlanSchema } from "./batchCooking";
import { consolidateBatchShoppingList } from "./batchCookingUtils";

describe("consolidateBatchShoppingList", () => {
  it("merges duplicate ingredients by normalized name and unit", () => {
    const plan = batchCookingPlanSchema.parse({
      title: "Semana",
      shoppingList: [
        { name: "Tomate", quantity: 2, unit: "kg", category: "Verduras", estimated: false, alternatives: [] },
        { name: " tomate ", quantity: 1.5, unit: "KG", category: "Verduras", estimated: true, alternatives: ["Tomate en conserva"] },
        { name: "Tomate", quantity: 3, unit: "unidades", category: "Verduras", estimated: false, alternatives: [] },
      ],
    });
    const result = consolidateBatchShoppingList(plan);
    expect(result.shoppingList).toHaveLength(2);
    expect(result.shoppingList[0]).toMatchObject({ quantity: 3.5, estimated: true, alternatives: ["Tomate en conserva"] });
  });
});

