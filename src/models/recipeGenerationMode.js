import { hasThermomixTool, normalizeKitchenToolList } from "./kitchenToolNormalizer.js";

 












export function normalizeUtensils(input) {
  return normalizeKitchenToolList(input);
}

export function hasThermomix(utensils) {
  return hasThermomixTool(utensils);
}

export function buildRecipeGenerationMode(utensils) {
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
