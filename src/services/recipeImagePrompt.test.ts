import { describe, expect, it } from "vitest";
import { recipeSchema } from "../models/recipe";
import { buildRecipeCoverPrompt, buildRecipeStepPrompt } from "./recipeImagePrompt";

const recipe = recipeSchema.parse({
  title: "Tomate salteado",
  summary: { whatItIs: "Tomate dorado en sartén" },
  ingredients: [{ name: "tomate", quantity: 200, unit: "g", substitutions: ["calabacín"] }],
  tools: [{ name: "sartén" }],
  steps: [{ instruction: "Corta el tomate en dados.", stepIngredients: ["tomate"] }],
  keyPoints: {},
});

describe("photographic recipe prompts", () => {
  it("grounds the cover in actual ingredients and preparation without substitutions", () => {
    const prompt = buildRecipeCoverPrompt(recipe);
    expect(prompt).toContain("200 g tomate");
    expect(prompt).toContain("sartén");
    expect(prompt).toContain("Corta el tomate en dados.");
    expect(prompt).not.toContain("calabacín");
    expect(prompt).toContain("No añadas ingredientes");
  });

  it("puts the current instruction before general recipe context", () => {
    const step = { ...recipe.steps[0], instruction: "Dora el tomate.", text: "Texto antiguo." };
    const prompt = buildRecipeStepPrompt(recipe, step, 1);
    expect(prompt).toContain("paso 2. Acción exacta: Dora el tomate.");
    expect(prompt).not.toContain("Texto antiguo.");
    expect(prompt).toContain("No adelantes pasos");
  });

  it("supports legacy step text and missing step ingredient references", () => {
    const step = { ...recipe.steps[0], instruction: "", text: "Sirve caliente.", stepIngredients: [] };
    expect(buildRecipeStepPrompt(recipe, step, 0)).toContain("Acción exacta: Sirve caliente.");
    expect(buildRecipeStepPrompt(recipe, step, 0)).toContain("solo los mencionados en la instrucción");
  });

  it("bounds large contexts within the authenticated endpoint limit", () => {
    const large = { ...recipe, title: "x".repeat(1000), ingredients: Array(100).fill(recipe.ingredients[0]), tools: Array(100).fill({ name: "x".repeat(100) }), summary: { ...recipe.summary, whatItIs: "x".repeat(4000) }, steps: Array(100).fill(recipe.steps[0]) };
    expect(buildRecipeCoverPrompt(large).length).toBeLessThanOrEqual(6000);
    expect(buildRecipeStepPrompt(large, { ...recipe.steps[0], instruction: "x".repeat(4000), stepIngredients: Array(100).fill("tomate") }, 0).length).toBeLessThanOrEqual(6000);
  });
});
