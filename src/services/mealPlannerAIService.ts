import type { AppLanguage } from "@/models/language";
import type { Recipe } from "@/models/recipe";
import type { RecipeRequest } from "@/models/recipeRequest";
import { recipeRepository } from "@/repositories/recipeRepository";
import type { PlannerSetupDraft } from "@/features/meal-planner/mealPlannerSetupModel";

const MAX_GENERATED_RECIPES = 7;
const CONCURRENCY = 2;

export function buildPlannerRecipeRequests(setup: PlannerSetupDraft, language: AppLanguage): RecipeRequest[] {
  const mealCount = Math.max(1, setup.meals.length * 7);
  const count = Math.min(MAX_GENERATED_RECIPES, mealCount);
  return Array.from({ length: count }, (_, index) => ({
    mainIngredient: "",
    desiredDish: `${setup.goal}: receta semanal diferente ${index + 1} de ${count}`,
    recipeDetails: [
      `Receta ${setup.goal.toLowerCase()} para un plan semanal variado.`,
      `Presupuesto semanal aproximado ${setup.budget} euros en ${setup.store}.`,
      "Evita repetir el plato y prioriza ingredientes fáciles de encontrar.",
    ].join(" "),
    servings: setup.people,
    availableTools: setup.appliances,
    unavailableTools: [],
    avoidedTools: [],
    dietaryRestrictions: setup.avoidedIngredients,
    availableIngredients: setup.availableIngredients,
    mode: "classic",
    language,
  }));
}

async function runWithConcurrency<T, R>(items: T[], worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  async function runWorker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, runWorker));
  return results;
}

export const mealPlannerAIService = {
  async generateAndSave(uid: string, setup: PlannerSetupDraft, language: AppLanguage, onProgress?: (completed: number, total: number) => void): Promise<Recipe[]> {
    const requests = buildPlannerRecipeRequests(setup, language);
    let completed = 0;
    const generated = await runWithConcurrency(requests, async (request) => {
      const recipe = await recipeRepository.generate(request);
      completed += 1;
      onProgress?.(completed, requests.length);
      return recipe;
    });

    return Promise.all(generated.map(async (recipe) => {
      const id = await recipeRepository.save(uid, { ...recipe, source: "generated" });
      return { ...recipe, id, source: "generated" as const };
    }));
  },
};
