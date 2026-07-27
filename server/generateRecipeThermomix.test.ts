import { describe, expect, it } from "vitest";
import { generateRecipeTestUtils } from "../api/generate-recipe";

const { RecipeJsonCanonicalizer, RecipePromptBuilder } = generateRecipeTestUtils;

function thermomixCandidate() {
  return {
    title: "Crema de calabacin en Thermomix",
    summary: { whatItIs: "Crema suave", difficulty: "Facil", estimatedTimeMinutes: 25 },
    servings: 2,
    ingredients: [
      { name: "Calabacin", quantity: 500, unit: "g", substitutions: [], budgetSubstitutions: [], baseQuantity: 500 },
      { name: "Cebolla", quantity: 80, unit: "g", substitutions: [], budgetSubstitutions: [], baseQuantity: 80 },
    ],
    tools: [{ name: "Thermomix", alternative: "" }],
    steps: [
      {
        title: "Sofrito",
        instruction: "Sofrie cebolla y aceite en Thermomix 7 minutos a 120 C, velocidad 1, cubilete quitado.",
        text: "Sofrie cebolla y aceite en Thermomix 7 minutos a 120 C, velocidad 1, cubilete quitado.",
        timeMinutes: 7,
        timerSeconds: 420,
        visualCue: "cebolla brillante",
        stepIngredients: ["Cebolla"],
        beginnerTip: "",
        commonMistake: "",
        visualReference: "",
      },
      {
        title: "Coccion y triturado",
        instruction: "Cocina el calabacin en Thermomix 15 minutos a 100 C velocidad 1 y tritura 30 segundos velocidad 6.",
        text: "Cocina el calabacin en Thermomix 15 minutos a 100 C velocidad 1 y tritura 30 segundos velocidad 6.",
        timeMinutes: 16,
        timerSeconds: 960,
        visualCue: "crema fina",
        stepIngredients: ["Calabacin"],
        beginnerTip: "",
        commonMistake: "",
        visualReference: "",
      },
    ],
    machineInstructions: [
      {
        type: "thermomix",
        appliesToStep: 1,
        data: {
          accion: "sofrito",
          tiempo: "7 min",
          temperatura: "120 C",
          velocidad: "1",
          giroInverso: false,
          mariposa: false,
          varoma: false,
          cubilete: "quitado",
          estadoEsperado: "cebolla brillante",
        },
      },
      {
        type: "thermomix",
        appliesToStep: 2,
        data: {
          accion: "coccion y triturado",
          tiempo: "15 min + 30 s",
          temperatura: "100 C",
          velocidad: "1 y 6",
          giroInverso: false,
          mariposa: false,
          varoma: false,
          cubilete: "puesto",
          estadoEsperado: "crema fina",
        },
      },
    ],
  };
}

describe("generate-recipe Thermomix priority", () => {
  it("prioritizes saved fridge items by default and limits the shopping list", () => {
    const prompt = new RecipePromptBuilder().buildUserPrompt({
      desiredDish: "pasta cremosa",
      availableIngredients: ["Tomate (4 unit)", "Queso (250 g)"],
      mode: "classic",
    });

    expect(prompt).toContain("Inventario guardado del usuario");
    expect(prompt).toContain("Tomate (4 unit)");
    expect(prompt).toContain("compras imprescindibles");
    expect(prompt).toContain("studentShopping.buyOnlyIfMissing");
  });

  it("respects the explicit fridge opt-out in classic generation", () => {
    const prompt = new RecipePromptBuilder().buildUserPrompt({
      desiredDish: "ramen",
      availableIngredients: ["Huevos (6 unit)"],
      prioritizeFridge: false,
      mode: "classic",
    });

    expect(prompt).toContain("ha desactivado su uso");
  });

  it("adds the critical Thermomix rule to the AI prompt when Thermomix is available", () => {
    const prompt = new RecipePromptBuilder().buildUserPrompt({
      desiredDish: "crema de calabacin",
      availableTools: ["TM6", "Sarten", "Horno"],
      avoidedTools: [],
      servings: 2,
      mode: "classic",
    });

    expect(prompt).toContain("Modo de generacion=thermomix_first");
    expect(prompt).toContain("REGLA CRITICA DE THERMOMIX");
    expect(prompt).toContain("machineInstructions");
  });

  it("does not activate Thermomix mode when Thermomix is only avoided", () => {
    const prompt = new RecipePromptBuilder().buildUserPrompt({
      desiredDish: "tortilla",
      availableTools: ["Sarten"],
      avoidedTools: ["Thermomix"],
      servings: 2,
      mode: "classic",
    });

    expect(prompt).toContain("Modo de generacion=standard");
    expect(prompt).not.toContain("REGLA CRITICA DE THERMOMIX");
  });

  it("accepts a Thermomix recipe with structured machine instructions", () => {
    const recipe = new RecipeJsonCanonicalizer().normalize(thermomixCandidate(), {
      availableTools: ["Thermomix"],
      desiredDish: "crema de calabacin",
      servings: 2,
      mode: "classic",
    });

    expect(recipe.machineInstructions).toHaveLength(2);
    expect(recipe.machineInstructions[0]).toMatchObject({
      type: "thermomix",
      appliesToStep: 1,
      data: {
        tiempo: "7 min",
        temperatura: "120 C",
        velocidad: "1",
      },
    });
  });

  it("rejects a generic recipe when Thermomix is selected", () => {
    const candidate = {
      ...thermomixCandidate(),
      title: "Crema generica",
      tools: [{ name: "Sarten", alternative: "" }],
      steps: [
        {
          title: "Preparacion",
          instruction: "Cocina las verduras en una olla hasta que esten tiernas y tritura al final.",
          text: "Cocina las verduras en una olla hasta que esten tiernas y tritura al final.",
          timeMinutes: 20,
          timerSeconds: 1200,
          visualCue: "verduras tiernas",
          stepIngredients: ["Calabacin"],
          beginnerTip: "",
          commonMistake: "",
          visualReference: "",
        },
      ],
      machineInstructions: [],
    };

    expect(() => new RecipeJsonCanonicalizer().normalize(candidate, {
      availableTools: ["Thermomix"],
      desiredDish: "crema de calabacin",
      servings: 2,
      mode: "classic",
    })).toThrow(/Thermomix/);
  });

  it("does not require machine instructions when Thermomix is not selected", () => {
    const candidate = {
      ...thermomixCandidate(),
      tools: [{ name: "Sarten", alternative: "" }],
      machineInstructions: [],
    };

    expect(() => new RecipeJsonCanonicalizer().normalize(candidate, {
      availableTools: ["Sarten"],
      desiredDish: "crema de calabacin",
      servings: 2,
      mode: "classic",
    })).not.toThrow();
  });
});
