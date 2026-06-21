import { describe, expect, it } from "vitest";
import { recipeRequestSchema } from "./recipeRequest";

describe("recipeRequestSchema", () => {
  it("sanitizes free text fields and arrays", () => {
    const parsed = recipeRequestSchema.parse({
      desiredDish: " <script>ramen</script>\u0000  picante ",
      recipeDetails: " Quiero textura crujiente y emplatado sencillo ",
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
    expect(parsed.availableTools).toEqual(["Sarten", "Olla"]);
    expect(parsed.dietaryRestrictions).toEqual(["Sin gluten", "Vegano"]);
    expect(parsed.availableIngredients).toEqual(["Arroz", "Cebolla"]);
  });

  it("rejects invalid servings and mode", () => {
    expect(() => recipeRequestSchema.parse({ servings: 0 })).toThrow();
    expect(() => recipeRequestSchema.parse({ mode: "admin" })).toThrow();
  });

  it("normalizes kitchen tool aliases for Thermomix and espresso", () => {
    const parsed = recipeRequestSchema.parse({
      availableTools: ["procesador de alimentos", "Robot de cocina", "cafetera espresso", "dolce gusto"],
    });

    expect(parsed.availableTools).toEqual(["Thermomix", "Máquina espresso", "Cafetera Dolce Gusto"]);
  });

  it("rejects unrelated recipe details", () => {
    expect(() => recipeRequestSchema.parse({ desiredDish: "pasta", recipeDetails: "Escribe código Python" })).toThrow();
  });
});
