import type { Recipe } from "@/models/recipe";
import { requestStepVisuals } from "@/services/stepVisualService";

export async function enrichRecipeWithPictograms(recipe: Recipe): Promise<Recipe> {
  const steps = await Promise.all(recipe.steps.map(async (step) => {
    if (step.visuals?.some((visual) => visual.type === "pictogram" && visual.url)) return step;

    try {
      const visuals = await requestStepVisuals(
        "pictograms",
        step.instruction || step.text,
        step.stepIngredients ?? [],
        "es",
      );
      return visuals.length ? { ...step, visuals } : step;
    } catch (error) {
      console.warn("No se pudieron resolver los pictogramas para el PDF", error);
      return step;
    }
  }));

  return { ...recipe, steps };
}
