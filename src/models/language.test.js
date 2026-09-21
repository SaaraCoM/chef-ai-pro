import { describe, expect, it } from "vitest";
import { getLanguagePromptName, normalizeAppLanguage, SUPPORTED_LANGUAGES } from "./language";

describe("language model", () => {
  it("supports the six configured languages", () => {
    expect(SUPPORTED_LANGUAGES.map((language) => language.code)).toEqual(["en", "es", "de", "it", "fr", "pt"]);
  });

  it("falls back safely to English for legacy or invalid values", () => {
    expect(normalizeAppLanguage(undefined)).toBe("en");
    expect(normalizeAppLanguage("invalid")).toBe("en");
  });

  it("provides explicit prompt names for recipe generation", () => {
    expect(getLanguagePromptName("de")).toBe("German");
    expect(getLanguagePromptName("it")).toBe("Italian");
    expect(getLanguagePromptName("fr")).toBe("French");
    expect(getLanguagePromptName("pt")).toBe("Portuguese");
  });
});
