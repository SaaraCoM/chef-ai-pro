import { describe, expect, it } from "vitest";
import { buildPlannerRecipeRequests } from "./mealPlannerAIService";
import { defaultPlannerSetup } from "@/features/meal-planner/mealPlannerSetupModel";

describe("buildPlannerRecipeRequests", () => {
  it("builds at most seven distinct authenticated generator requests", () => {
    const requests = buildPlannerRecipeRequests({
      ...defaultPlannerSetup(), store: "Mercadona", people: 4,
      avoidedIngredients: ["Gluten"], appliances: ["Horno"],
    }, "es");

    expect(requests).toHaveLength(7);
    expect(new Set(requests.map((request) => request.desiredDish)).size).toBe(7);
    expect(requests[0]).toMatchObject({ servings: 4, dietaryRestrictions: ["Gluten"], availableIngredients: [], availableTools: ["Horno"], language: "es" });
  });
});
