import { describe, expect, it } from "vitest";
import { buildPlanFromRecipes, defaultPlannerSetup } from "./mealPlannerSetupModel";
import type { Recipe } from "@/models/recipe";
import type { PlannerSetupDraft } from "./mealPlannerSetupModel";

describe("buildPlanFromRecipes", () => {
  it("builds seven days using only selected meal slots", () => {
    const setup: PlannerSetupDraft = { ...defaultPlannerSetup(), meals: ["lunch", "dinner"] };
    const recipes = [
      { id: "one", title: "Recipe one" },
      { id: "two", title: "Recipe two" },
    ] as Recipe[];

    const plan = buildPlanFromRecipes("2026-07-06", setup, recipes);

    expect(Object.keys(plan.days)).toHaveLength(7);
    expect(plan.days["2026-07-06"].lunch?.recipeId).toBe("one");
    expect(plan.days["2026-07-06"].dinner?.recipeId).toBe("two");
    expect(plan.days["2026-07-06"].breakfast).toBeUndefined();
  });

  it("returns an editable empty week when no recipes are saved", () => {
    expect(buildPlanFromRecipes("2026-07-06", defaultPlannerSetup(), []).days).toEqual({});
  });
});
