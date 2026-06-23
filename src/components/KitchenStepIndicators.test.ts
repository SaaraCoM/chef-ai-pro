import { describe, expect, it } from "vitest";
import {
  getCoffeeMachineSettings,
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
      text: "Cocina en Thermomix modo sofreir 7 minutos a 120 C, velocidad 1, sentido inverso con mariposa.",
    };
    expect(getThermomixSettings(step)).toMatchObject({
      mode: "Sofreir",
      speed: "1",
      temperature: "120 C",
      time: "7 minutos",
      reverse: true,
      butterfly: true,
    });
  });

  it("detects Dolce Gusto and reads explicit water bars", () => {
    const step = { ...baseStep, text: "Prepara el espresso en Dolce Gusto con 3 barras de agua." };
    expect(stepUsesDolceGusto(baseRecipe, step)).toBe(true);
    expect(getDolceGustoWaterLevel(step)).toMatchObject({
      bars: 3,
      label: "3 rayitas",
      milliliters: 80,
      volumeLabel: "80 ml aprox.",
      confidence: "explicit",
    });
  });

  it("estimates Dolce Gusto bars from milliliters", () => {
    const step = { ...baseStep, text: "Usa 120 ml en la capsula Dolce Gusto." };
    expect(getDolceGustoWaterLevel(step).bars).toBe(4);
  });

  it("maps 200 ml or more to seven Dolce Gusto water bars", () => {
    const step = { ...baseStep, text: "Usa 200 ml en la capsula Dolce Gusto." };
    expect(getDolceGustoWaterLevel(step)).toMatchObject({
      bars: 7,
      label: "7 rayitas",
      volumeLabel: "200 ml",
    });
  });

  it("treats Dolce Gusto plus espresso as a universal coffee maker on coffee steps", () => {
    const recipe = { tools: [{ name: "Cafetera Dolce Gusto" }, { name: "Maquina espresso" }] } as Recipe;
    const servingStep = { ...baseStep, text: "Sirve el postre en vasos frios." };
    const coffeeStep = { ...baseStep, text: "Prepara 8 g de cafe con molienda fina y nivel 2 de agua." };

    expect(stepUsesDolceGusto(recipe, servingStep)).toBe(false);
    expect(stepUsesDolceGusto(recipe, coffeeStep)).toBe(true);
    expect(getDolceGustoWaterLevel(coffeeStep).bars).toBe(2);
    expect(getCoffeeMachineSettings(coffeeStep)).toMatchObject({
      grams: "8 g",
      grind: "Fina",
      format: "Cafe molido",
    });
  });

  it("detects direct universal coffee maker tools on coffee steps", () => {
    const recipe = { tools: [{ name: "Cafetera universal" }] } as Recipe;
    const coffeeStep = { ...baseStep, text: "Extrae un espresso con 18 g de cafe y 36 ml en taza." };

    expect(stepUsesDolceGusto(recipe, coffeeStep)).toBe(true);
  });
});
