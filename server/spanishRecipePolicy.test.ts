import { expect, it } from "vitest";
import { RecipePromptBuilder } from "../api/generate-recipe";

it("forces Spanish even when the client requests English", () => {
  const builder = new RecipePromptBuilder();
  expect(builder.getSystemPrompt()).toContain("español");
  expect(builder.buildUserPrompt({ language: "en", desiredDish: "tomato rice" })).toContain("Idioma obligatorio de toda la receta=Español");
  expect(builder.getSystemPrompt()).toContain("No incluyas enlaces Markdown");
});
