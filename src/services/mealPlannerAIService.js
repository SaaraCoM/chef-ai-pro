 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }


import { recipeRepository } from "@/repositories/recipeRepository";


const MAX_GENERATED_RECIPES = 7;
const CONCURRENCY = 2;

export function buildPlannerRecipeRequests(setup, language) {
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
    availableIngredients: [],
    mode: "classic",
    language,
  }));
}

async function runWithConcurrency(items, worker) {
  const results = new Array(items.length);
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
  async generateAndSave(uid, setup, language, onProgress) {
    const requests = buildPlannerRecipeRequests(setup, language);
    let completed = 0;
    const generated = await runWithConcurrency(requests, async (request) => {
      const recipe = await recipeRepository.generate(request);
      completed += 1;
      _optionalChain([onProgress, 'optionalCall', _2 => _2(completed, requests.length)]);
      return recipe;
    });

    return Promise.all(generated.map(async (recipe) => {
      const id = await recipeRepository.save(uid, { ...recipe, source: "generated" });
      return { ...recipe, id, source: "generated"  };
    }));
  },
};
