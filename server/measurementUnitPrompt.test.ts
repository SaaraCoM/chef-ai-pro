import { describe, expect, it } from "vitest";
import { RecipePromptBuilder } from "../api/generate-recipe";

describe("recipe measurement prompt", () => {
  it("defaults older requests to grams", () => {
    const prompt = new RecipePromptBuilder().buildUserPrompt({ desiredDish: "pasta" });
    expect(prompt).toContain("Unidad de medida obligatoria=gramos (g)");
  });

  it("distinguishes US and imperial ounces", () => {
    const usPrompt = new RecipePromptBuilder().buildUserPrompt({ desiredDish: "pasta", measurementUnit: "us_ounces" });
    const imperialPrompt = new RecipePromptBuilder().buildUserPrompt({ desiredDish: "pasta", measurementUnit: "imperial_ounces" });

    expect(usPrompt).toContain("29,57 ml");
    expect(imperialPrompt).toContain("28,41 ml");
    expect(usPrompt).toContain("no mezcles con otro sistema");
  });
});
