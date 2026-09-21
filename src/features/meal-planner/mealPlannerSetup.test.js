 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { describe, expect, it } from "vitest";
import { buildPlanFromRecipes, defaultPlannerSetup } from "./mealPlannerSetupModel";



describe("buildPlanFromRecipes", () => {
  it("builds seven days using only selected meal slots", () => {
    const setup = { ...defaultPlannerSetup(), meals: ["lunch", "dinner"] };
    const recipes = [
      { id: "one", title: "Recipe one" },
      { id: "two", title: "Recipe two" },
    ] ;

    const plan = buildPlanFromRecipes("2026-07-06", setup, recipes);

    expect(Object.keys(plan.days)).toHaveLength(7);
    expect(_optionalChain([plan, 'access', _ => _.days, 'access', _2 => _2["2026-07-06"], 'access', _3 => _3.lunch, 'optionalAccess', _4 => _4.recipeId])).toBe("one");
    expect(_optionalChain([plan, 'access', _5 => _5.days, 'access', _6 => _6["2026-07-06"], 'access', _7 => _7.dinner, 'optionalAccess', _8 => _8.recipeId])).toBe("two");
    expect(plan.days["2026-07-06"].breakfast).toBeUndefined();
  });

  it("returns an editable empty week when no recipes are saved", () => {
    expect(buildPlanFromRecipes("2026-07-06", defaultPlannerSetup(), []).days).toEqual({});
  });
});
