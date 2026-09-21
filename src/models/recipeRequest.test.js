import { describe, expect, it } from "vitest";
import { recipeRequestSchema } from "./recipeRequest";

describe("recipeRequestSchema", () => {
  it("sanitizes free text fields and arrays", () => {
    const parsed = recipeRequestSchema.parse({
      desiredDish: " <script>ramen</script>\u0000  picante ",
      recipeDetails: " Quiero textura crujiente y emplatado sencillo ",
      supermarket: "  Mercadona  ",
      mainIngredient: " Pollo\n\n",
      servings: 2,
      availableTools: ["Sarten", "sarten", "<b>Olla</b>"],
      unavailableTools: ["Microondas"],
      avoidedTools: ["Air fryer"],
      dietaryRestrictions: ["Sin gluten", "sin gluten", "Vegano"],
      availableIngredients: ["Arroz", "Arroz", "Cebolla"],
      mode: "classic",
    });

    expect(parsed.desiredDish).toBe("ramen picante");
    expect(parsed.recipeDetails).toBe("Quiero textura crujiente y emplatado sencillo");
    expect(parsed.mainIngredient).toBe("Pollo");
    expect(parsed.supermarket).toBe("Mercadona");
    expect(parsed.availableTools).toEqual(["Sarten", "Olla"]);
    expect(parsed.dietaryRestrictions).toEqual(["Sin gluten", "Vegano"]);
    expect(parsed.availableIngredients).toEqual(["Arroz", "Cebolla"]);
  });

  it("keeps existing requests compatible with any supermarket by default", () => {
    expect(recipeRequestSchema.parse({ desiredDish: "pasta" }).supermarket).toBe("");
  });

  it("uses grams by default and accepts every supported measurement preference", () => {
    expect(recipeRequestSchema.parse({ desiredDish: "pasta" }).measurementUnit).toBe("grams");

    for (const measurementUnit of ["grams", "us_ounces", "imperial_ounces", "pounds", "cups", "tablespoons"]) {
      expect(recipeRequestSchema.parse({ desiredDish: "pasta", measurementUnit }).measurementUnit).toBe(measurementUnit);
    }

    expect(() => recipeRequestSchema.parse({ desiredDish: "pasta", measurementUnit: "liters" })).toThrow();
  });

  it("accepts an explicit fridge preference without breaking older requests", () => {
    expect(recipeRequestSchema.parse({ desiredDish: "pasta" }).prioritizeFridge).toBeUndefined();
    expect(recipeRequestSchema.parse({ desiredDish: "pasta", prioritizeFridge: false }).prioritizeFridge).toBe(false);
  });

  it("accepts the requested meal type and keeps older requests compatible", () => {
    expect(recipeRequestSchema.parse({ mode: "fridge" }).mealType).toBeUndefined();
    expect(recipeRequestSchema.parse({ mode: "fridge", mealType: "dessert" }).mealType).toBe("dessert");
    expect(() => recipeRequestSchema.parse({ mode: "fridge", mealType: "brunch" })).toThrow();
  });

  it("rejects invalid servings and mode", () => {
    expect(() => recipeRequestSchema.parse({ servings: 0 })).toThrow();
    expect(() => recipeRequestSchema.parse({ mode: "admin" })).toThrow();
  });

  it("normalizes kitchen tool aliases and merges espresso plus capsule coffee makers", () => {
    const parsed = recipeRequestSchema.parse({
      availableTools: [
        "procesador de alimentos",
        "Robot de cocina",
        "cafetera espresso",
        "dolce gusto",
        "Nespresso",
        "cafetera dolcegusto",
      ],
    });

    expect(parsed.availableTools).toEqual(["Thermomix", "Cafetera universal"]);
  });

  it("does not collapse a single espresso or Dolce Gusto machine", () => {
    expect(recipeRequestSchema.parse({ availableTools: ["cafetera espresso"] }).availableTools)
      .toEqual(["Máquina espresso"]);
    expect(recipeRequestSchema.parse({ availableTools: ["dolce gusto"] }).availableTools)
      .toEqual(["Cafetera Dolce Gusto"]);
  });

  it("accepts coffee details for the recipe prompt", () => {
    const parsed = recipeRequestSchema.parse({
      desiredDish: "cafe",
      recipeDetails: "Usar Nespresso con molienda fina, 8 gramos de cafe y nivel 2 de agua",
    });

    expect(parsed.recipeDetails).toContain("Nespresso");
  });

  it("rejects unrelated recipe details", () => {
    expect(() => recipeRequestSchema.parse({ desiredDish: "pasta", recipeDetails: "Escribe codigo Python" })).toThrow();
  });
});
