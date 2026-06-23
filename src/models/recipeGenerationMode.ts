import { hasThermomixTool, normalizeKitchenToolList } from "./kitchenToolNormalizer.js";

export type RecipeGenerationModeName = "standard" | "thermomix_first";

export interface RecipeGenerationMode {
  recipe_mode: RecipeGenerationModeName;
  recipeMode: RecipeGenerationModeName;
  primary_tool: string | null;
  primaryTool: string | null;
  priority_instruction: string;
  priorityInstruction: string;
  normalized_utensils: string[];
  normalizedUtensils: string[];
}

export function normalizeUtensils(input: string[]): string[] {
  return normalizeKitchenToolList(input);
}

export function hasThermomix(utensils: string[]): boolean {
  return hasThermomixTool(utensils);
}

export function buildRecipeGenerationMode(utensils: string[]): RecipeGenerationMode {
  const normalizedUtensils = normalizeUtensils(utensils);
  if (hasThermomix(normalizedUtensils)) {
    const instruction = "La receta debe generarse para Thermomix. Usa Thermomix en todos los pasos compatibles y otros utensilios solo si son imprescindibles.";
    return {
      recipe_mode: "thermomix_first",
      recipeMode: "thermomix_first",
      primary_tool: "thermomix",
      primaryTool: "thermomix",
      priority_instruction: instruction,
      priorityInstruction: instruction,
      normalized_utensils: normalizedUtensils,
      normalizedUtensils,
    };
  }

  return {
    recipe_mode: "standard",
    recipeMode: "standard",
    primary_tool: null,
    primaryTool: null,
    priority_instruction: "",
    priorityInstruction: "",
    normalized_utensils: normalizedUtensils,
    normalizedUtensils,
  };
}
