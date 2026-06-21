import { describe, expect, it } from "vitest";
import {
  getDolceGustoWaterLevel,
  getThermomixSettings,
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

  it("does not mark every step as Thermomix just because the recipe has the tool", () => {
    const recipe = { tools: [{ name: "Thermomix" }] } as Recipe;
    const step = { ...baseStep, text: "Sirve la crema en cuencos y decora con aceite." };
    expect(stepUsesThermomix(recipe, step)).toBe(false);
  });

  it("reads Thermomix widgets from step settings", () => {
    const step = {
      ...baseStep,
      text: "Cocina en Thermomix modo sofreir 7 minutos a 120 ºC, velocidad 1, sentido inverso con mariposa.",
    };
    expect(getThermomixSettings(step)).toMatchObject({
      mode: "Sofreir",
      speed: "1",
      temperature: "120 ºC",
      time: "7 minutos",
      reverse: true,
      butterfly: true,
    });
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
