 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { beforeEach, describe, expect, it } from "vitest";
import { recipeSchema } from "@/models/recipe";
import { GENERATED_RECIPE_SESSION_KEY, useRecipeStore } from "./recipeStore";

const recipe = recipeSchema.parse({
  title: "Sopa de prueba",
  summary: { whatItIs: "Sopa", difficulty: "Fácil", estimatedTimeMinutes: 20 },
  servings: 2,
  ingredients: [{ name: "Caldo", quantity: 500, unit: "ml", substitutions: [], budgetSubstitutions: [] }],
  steps: [{ text: "Añade 500 ml de caldo." }],
  keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
});

describe("recipeStore servings and measurement display", () => {
  beforeEach(() => {
    sessionStorage.clear();
    useRecipeStore.getState().setRecipe(null);
    useRecipeStore.getState().setRecipe(recipe);
  });

  it("updates servings from the immutable base quantity and persists the result", () => {
    useRecipeStore.getState().setServings(4);
    expect(_optionalChain([useRecipeStore, 'access', _ => _.getState, 'call', _2 => _2(), 'access', _3 => _3.current, 'optionalAccess', _4 => _4.servings])).toBe(4);
    expect(_optionalChain([useRecipeStore, 'access', _5 => _5.getState, 'call', _6 => _6(), 'access', _7 => _7.current, 'optionalAccess', _8 => _8.ingredients, 'access', _9 => _9[0], 'access', _10 => _10.quantity])).toBe(1000);

    useRecipeStore.getState().setServings(3);
    expect(_optionalChain([useRecipeStore, 'access', _11 => _11.getState, 'call', _12 => _12(), 'access', _13 => _13.current, 'optionalAccess', _14 => _14.ingredients, 'access', _15 => _15[0], 'access', _16 => _16.quantity])).toBe(750);
    expect(JSON.parse(_nullishCoalesce(sessionStorage.getItem(GENERATED_RECIPE_SESSION_KEY), () => ( "{}"))).servings).toBe(3);
  });

  it("persists the chosen display unit for cooking mode", () => {
    useRecipeStore.getState().setMeasurementUnit("cups");
    expect(_optionalChain([useRecipeStore, 'access', _17 => _17.getState, 'call', _18 => _18(), 'access', _19 => _19.current, 'optionalAccess', _20 => _20.displayMeasurementUnit])).toBe("cups");
    expect(JSON.parse(_nullishCoalesce(sessionStorage.getItem(GENERATED_RECIPE_SESSION_KEY), () => ( "{}"))).displayMeasurementUnit).toBe("cups");
  });

  it("keeps personal notes when the recipe is stored in the session", () => {
    useRecipeStore.getState().setRecipe({ ...recipe, notes: "Use less salt next time." });
    expect(_optionalChain([useRecipeStore, 'access', _21 => _21.getState, 'call', _22 => _22(), 'access', _23 => _23.current, 'optionalAccess', _24 => _24.notes])).toBe("Use less salt next time.");
    expect(JSON.parse(_nullishCoalesce(sessionStorage.getItem(GENERATED_RECIPE_SESSION_KEY), () => ( "{}"))).notes)
      .toBe("Use less salt next time.");
  });
});
