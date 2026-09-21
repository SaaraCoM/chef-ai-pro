import { describe, expect, it } from "vitest";
import { buildRecipeGenerationMode, hasThermomix, normalizeUtensils } from "./recipeGenerationMode";

describe("recipeGenerationMode", () => {
  it("detects Thermomix aliases and normalizes them to Thermomix", () => {
    expect(normalizeUtensils(["thermomix", "Thermomix", "TM6", "TM5", "robot thermomix"])).toEqual(["Thermomix"]);
    expect(hasThermomix(["TM6"])).toBe(true);
  });

  it("sets thermomix_first mode when Thermomix is selected alone", () => {
    expect(buildRecipeGenerationMode(["Thermomix"])).toMatchObject({
      recipe_mode: "thermomix_first",
      primary_tool: "thermomix",
      normalized_utensils: ["Thermomix"],
    });
  });

  it("keeps Thermomix as primary tool when other utensils are selected", () => {
    expect(buildRecipeGenerationMode(["Sarten", "TM5", "Horno"])).toMatchObject({
      recipe_mode: "thermomix_first",
      primary_tool: "thermomix",
      normalized_utensils: ["Sarten", "Thermomix", "Horno"],
    });
  });

  it("uses standard mode when Thermomix is not selected", () => {
    expect(buildRecipeGenerationMode(["Sarten", "Horno"])).toMatchObject({
      recipe_mode: "standard",
      primary_tool: null,
    });
  });
});
