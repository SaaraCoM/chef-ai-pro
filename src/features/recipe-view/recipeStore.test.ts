import { beforeEach, describe, expect, it } from "vitest";
import { recipeSchema } from "@/models/recipe";
import { GENERATED_RECIPE_SESSION_KEY, useRecipeStore } from "./recipeStore";

const recipe = recipeSchema.parse({
  title: "Sopa de prueba",
  summary: { whatItIs: "Sopa", difficulty: "Fácil", estimatedTimeMinutes: 20 },
  servings: 2,
  ingredients: [{ name: "Caldo", quantity: 500, unit: "ml", substitutions: [], budgetSubstitutions: [] }],
  steps: [{ text: "Añade 500 ml de caldo." }],
  keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
});

describe("recipeStore servings and measurement display", () => {
  beforeEach(() => {
    sessionStorage.clear();
    useRecipeStore.getState().setRecipe(null);
    useRecipeStore.getState().setRecipe(recipe);
  });

  it("updates servings from the immutable base quantity and persists the result", () => {
    useRecipeStore.getState().setServings(4);
    expect(useRecipeStore.getState().current?.servings).toBe(4);
    expect(useRecipeStore.getState().current?.ingredients[0].quantity).toBe(1_000);

    useRecipeStore.getState().setServings(3);
    expect(useRecipeStore.getState().current?.ingredients[0].quantity).toBe(750);
    expect(JSON.parse(sessionStorage.getItem(GENERATED_RECIPE_SESSION_KEY) ?? "{}").servings).toBe(3);
  });

  it("persists the chosen display unit for cooking mode", () => {
    useRecipeStore.getState().setMeasurementUnit("cups");
    expect(useRecipeStore.getState().current?.displayMeasurementUnit).toBe("cups");
    expect(JSON.parse(sessionStorage.getItem(GENERATED_RECIPE_SESSION_KEY) ?? "{}").displayMeasurementUnit).toBe("cups");
  });

  it("keeps personal notes when the recipe is stored in the session", () => {
    useRecipeStore.getState().setRecipe({ ...recipe, notes: "Use less salt next time." });
    expect(useRecipeStore.getState().current?.notes).toBe("Use less salt next time.");
    expect(JSON.parse(sessionStorage.getItem(GENERATED_RECIPE_SESSION_KEY) ?? "{}").notes)
      .toBe("Use less salt next time.");
  });
});
