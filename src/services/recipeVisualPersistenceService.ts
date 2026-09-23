import type { Recipe } from "@/models/recipe";
import { requestImageCommand, requestStepVisuals } from "@/services/stepVisualService";
import { isArasaacPictogram, type VisualElement } from "@/models/visualElement";

export type PictogramRecipe = Recipe & {
  ingredientVisuals: VisualElement[][];
  pictogramsUnavailable: boolean;
};

export async function enrichRecipeWithPictograms(recipe: Recipe): Promise<PictogramRecipe> {
  let pictogramsUnavailable = false;
  const ingredients = new Map<string, Promise<VisualElement[]>>();
  const ingredientVisuals = await Promise.all(recipe.ingredients.map(({ name }) => {
    if (!ingredients.has(name)) {
      ingredients.set(name, requestImageCommand(name, "pictogram").catch(() => []));
    }
    return ingredients.get(name)!;
  }));
  if (ingredientVisuals.some((items) => !items.some((item) => item.type === "pictogram" && item.url))) {
    pictogramsUnavailable = true;
  }
  const steps = await Promise.all(recipe.steps.map(async (step) => {
    const existing = step.visuals?.filter((visual) => visual.type === "pictogram") ?? [];
    if (existing.length && existing.every(isArasaacPictogram)) return step;

    try {
      const visuals = await requestStepVisuals(
        "pictograms",
        step.instruction || step.text,
        step.stepIngredients?.length ? step.stepIngredients : recipe.ingredients.map(({ name }) => name),
        "es",
      );
      if (!visuals.length || visuals.some((visual) => !visual.url)) pictogramsUnavailable = true;
      return visuals.length ? { ...step, visuals } : step;
    } catch {
      pictogramsUnavailable = true;
      return step;
    }
  }));

  return { ...recipe, steps, ingredientVisuals, pictogramsUnavailable };
}
