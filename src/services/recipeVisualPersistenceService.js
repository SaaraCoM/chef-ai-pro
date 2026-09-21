 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }
import { requestStepVisuals } from "@/services/stepVisualService";

export async function enrichRecipeWithPictograms(recipe) {
  const steps = await Promise.all(recipe.steps.map(async (step) => {
    if (_optionalChain([step, 'access', _ => _.visuals, 'optionalAccess', _2 => _2.some, 'call', _3 => _3((visual) => visual.type === "pictogram" && visual.url)])) return step;

    try {
      const visuals = await requestStepVisuals(
        "pictograms",
        step.instruction || step.text,
        _nullishCoalesce(step.stepIngredients, () => ( [])),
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
