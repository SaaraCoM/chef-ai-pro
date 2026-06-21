import { describe, expect, it } from "vitest";
import {
  getDolceGustoWaterLevel,
  stepUsesDolceGusto,
  stepUsesThermomix,
} from "./KitchenStepIndicators";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";

const baseStep: RecipeStep = {
  title: "",
  instruction: "",
  text: "",
  timeMinutes: 0,
  visualCue: "",
  timerSeconds: 0,
  stepIngredients: [],
  beginnerTip: "",
  commonMistake: "",
  visualReference: "",
};

const baseRecipe = {
  tools: [],
} as Recipe;

describe("KitchenStepIndicators", () => {
  it("detects Thermomix from step text", () => {
    const step = { ...baseStep, text: "Tritura en Thermomix 20 segundos a velocidad 5." };
    expect(stepUsesThermomix(baseRecipe, step)).toBe(true);
  });

  it("detects Dolce Gusto and reads explicit water bars", () => {
    const step = { ...baseStep, text: "Prepara el espresso en Dolce Gusto con 3 barras de agua." };
    expect(stepUsesDolceGusto(baseRecipe, step)).toBe(true);
    expect(getDolceGustoWaterLevel(step)).toEqual({
      bars: 3,
      label: "3 barras",
      confidence: "explicit",
    });
  });

  it("estimates Dolce Gusto bars from milliliters", () => {
    const step = { ...baseStep, text: "Usa 120 ml en la cápsula Dolce Gusto." };
    expect(getDolceGustoWaterLevel(step).bars).toBe(4);
  });
});
