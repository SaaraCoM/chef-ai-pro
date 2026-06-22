import { describe, expect, it } from "vitest";
import { AppError } from "@/core/errors";
import type { Recipe } from "@/models/recipe";
import { assertRecipeHasUsefulContent } from "./geminiRecipeAIService";

function baseRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    title: "Tortilla sencilla",
    summary: {
      whatItIs: "Tortilla basica",
      difficulty: "Facil",
      estimatedTimeMinutes: 15,
    },
    assumptions: [],
    kcal: 300,
    servings: 2,
    baseServings: 2,
    ingredients: [
      {
        name: "Huevos",
        quantity: 2,
        unit: "unidades",
        substitutions: [],
        budgetSubstitutions: [],
        baseQuantity: 2,
      },
    ],
    tools: [],
    machineInstructions: [],
    steps: [
      {
        title: "Cuajar",
        instruction: "Cuaja la mezcla en una sarten caliente durante unos minutos hasta que el huevo este firme.",
        text: "Cuaja la mezcla en una sarten caliente durante unos minutos hasta que el huevo este firme.",
        timeMinutes: 5,
        visualCue: "",
        timerSeconds: 300,
        stepIngredients: ["Huevos"],
        beginnerTip: "",
        commonMistake: "",
        visualReference: "",
      },
    ],
    keyPoints: {
      criticalTechniques: [],
      commonMistakes: [],
      howToKnowItIsDone: [],
    },
    variations: [],
    ...overrides,
  };
}

describe("assertRecipeHasUsefulContent", () => {
  it("accepts a recipe with real ingredients and real steps", () => {
    expect(() => assertRecipeHasUsefulContent(baseRecipe())).not.toThrow();
  });

  it("rejects recipes that only contain generated placeholders", () => {
    const recipe = baseRecipe({
      ingredients: [
        {
          name: "Ingrediente",
          quantity: 0,
          unit: "",
          substitutions: [],
          budgetSubstitutions: [],
        },
      ],
      steps: [
        {
          title: "Preparacion",
          instruction: "Prepara la receta siguiendo las cantidades indicadas.",
          text: "Prepara la receta siguiendo las cantidades indicadas.",
          timeMinutes: 0,
          visualCue: "",
          timerSeconds: 0,
          stepIngredients: [],
          beginnerTip: "",
          commonMistake: "",
          visualReference: "",
        },
      ],
    });

    expect(() => assertRecipeHasUsefulContent(recipe)).toThrow(AppError);
  });
});
