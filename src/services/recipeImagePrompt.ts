import type { Recipe } from "../models/recipe";
import type { RecipeStep } from "../models/recipeStep";

function context(recipe: Recipe): string {
  const ingredients = recipe.ingredients
    .map(({ name, quantity, unit }) => `${quantity} ${unit} ${name}`.trim())
    .join("; ");
  return `Receta: ${recipe.title.slice(0, 200)}. Ingredientes reales y cantidades: ${ingredients.slice(0, 2200)}. Utensilios de la receta: ${recipe.tools.map(tool => tool.name).join(", ").slice(0, 500)}. No añadas ingredientes, sustituciones, guarniciones ni utensilios ajenos a la preparación.`;
}

export function buildRecipeCoverPrompt(recipe: Recipe): string {
  return `Fotografía realista del resultado final. ${context(recipe)} Descripción del plato: ${recipe.summary.whatItIs.slice(0, 800)}. Preparación: ${recipe.steps.map(step => step.instruction || step.text).join(" ").slice(0, 1400)}. Respeta el método de cocción y la textura resultante. Sin texto ni logotipos.`;
}

export function buildRecipeStepPrompt(recipe: Recipe, step: RecipeStep, index: number): string {
  // Put the action first so context limits never replace it with a generic dish photo.
  return `Fotografía de proceso, paso ${index + 1}. Acción exacta: ${(step.instruction || step.text).slice(0, 2400)}. Ingredientes de este paso: ${step.stepIngredients.join(", ").slice(0, 500) || "solo los mencionados en la instrucción"}. ${context(recipe)} Muestra únicamente esta etapa, con el estado crudo o cocinado indicado. No adelantes pasos ni muestres el plato terminado salvo que la acción sea servir. Sin texto ni logotipos.`;
}
