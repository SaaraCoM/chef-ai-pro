 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }
import { requestImageCommand, requestStepVisuals } from "@/services/stepVisualService";
import { isArasaacPictogram, } from "@/models/visualElement";

 




export async function enrichRecipeWithPictograms(recipe) {
  let pictogramsUnavailable = false;
  const ingredients = new Map();
  const ingredientVisuals = await Promise.all(recipe.ingredients.map(({ name }) => {
    if (!ingredients.has(name)) {
      ingredients.set(name, requestImageCommand(name, "pictogram").catch(() => []));
    }
    return ingredients.get(name);
  }));
  if (ingredientVisuals.some((items) => !items.some((item) => item.type === "pictogram" && item.url))) {
    pictogramsUnavailable = true;
  }
  const steps = await Promise.all(recipe.steps.map(async (step) => {
    const existing = _nullishCoalesce(_optionalChain([step, 'access', _ => _.visuals, 'optionalAccess', _2 => _2.filter, 'call', _3 => _3((visual) => visual.type === "pictogram")]), () => ( []));
    if (existing.length && existing.every(isArasaacPictogram)) return step;

    try {
      const visuals = await requestStepVisuals(
        "pictograms",
        step.instruction || step.text,
        _optionalChain([step, 'access', _4 => _4.stepIngredients, 'optionalAccess', _5 => _5.length]) ? step.stepIngredients : recipe.ingredients.map(({ name }) => name),
        "es",
      );
      if (!visuals.length || visuals.some((visual) => !visual.url)) pictogramsUnavailable = true;
      return visuals.length ? { ...step, visuals } : step;
    } catch (e) {
      pictogramsUnavailable = true;
      return step;
    }
  }));

  return { ...recipe, steps, ingredientVisuals, pictogramsUnavailable };
}
