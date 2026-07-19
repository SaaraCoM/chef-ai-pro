import { describe, expect, it } from "vitest";
import { BatchCookingPromptBuilder } from "../api/generate-batch-cooking";
import { RecipePromptBuilder } from "../api/generate-recipe";

describe("supermarket prompts", () => {
  it("includes the supermarket and availability guard in recipe generation", () => {
    const prompt = new RecipePromptBuilder().buildUserPrompt({ desiredDish: "pasta", supermarket: "Lidl", servings: 2 });
    expect(prompt).toContain("Supermercado preferido=Lidl");
    expect(prompt).toMatch(/(sin|no) afirmar stock/i);
    expect(prompt).toMatch(/alternativa gen/i);
  });

  it("includes supermarket, allergies and imported recipes in batch generation", () => {
    const prompt = new BatchCookingPromptBuilder().buildUserPrompt({
      supermarket: "Carrefour",
      allergies: ["cacahuete"],
      existingRecipes: ["receta importada"],
      days: 7,
      servings: 3,
      meals: 14,
    });
    expect(prompt).toContain("Supermercado: Carrefour");
    expect(prompt).toContain("cacahuete");
    expect(prompt).toContain("receta importada");
    expect(prompt).toMatch(/No garantices disponibilidad/i);
  });
});
