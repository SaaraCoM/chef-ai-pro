 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import {
  batchCookingConfigSchema,
  batchCookingPlanSchema,
  storedBatchCookingPlanSchema,



} from "@/models/batchCooking";

import { consolidateBatchShoppingList } from "@/models/batchCookingUtils";

async function token() {
  const { data } = await supabase.auth.getSession();
  const accessToken = _optionalChain([data, 'access', _ => _.session, 'optionalAccess', _2 => _2.access_token]);
  if (!accessToken) throw new AppError("Tu sesión ha caducado.", "auth/session-missing");
  return accessToken;
}

async function api(path, init, timeoutMs = 20000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}`, ...init.headers },
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const error = _optionalChain([data, 'optionalAccess', _3 => _3.error]);
      throw new AppError(typeof error === "string" ? error : _optionalChain([error, 'optionalAccess', _4 => _4.message]) || "No se pudo procesar la cocina semanal.", _optionalChain([error, 'optionalAccess', _5 => _5.code]) || `http/${response.status}`);
    }
    return data ;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new AppError("La operación ha tardado demasiado. Inténtalo de nuevo.", "network/timeout");
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function recipeSummary(recipe) {
  return JSON.stringify({
    id: recipe.id,
    title: recipe.title,
    servings: recipe.servings,
    ingredients: recipe.ingredients.map(({ name, quantity, unit }) => ({ name, quantity, unit })),
    incomplete: _nullishCoalesce(_optionalChain([recipe, 'access', _6 => _6.importMetadata, 'optionalAccess', _7 => _7.incompleteFields]), () => ( [])),
    source: recipe.source,
  }).slice(0, 2000);
}

export const batchCookingService = {
  async generate(configInput, selectedRecipes) {
    const config = batchCookingConfigSchema.parse(configInput);
    const response = await api("/api/generate-batch-cooking", {
      method: "POST",
      body: JSON.stringify({
        mode: "generate",
        servings: config.people,
        meals: config.days * config.mealsPerDay.length,
        days: config.days,
        mealsPerDay: config.mealsPerDay,
        restrictions: config.dietaryPreferences,
        allergies: config.allergies,
        excludedIngredients: config.excludedIngredients,
        nutritionalGoal: config.nutritionalGoal,
        supermarket: config.supermarket,
        existingRecipes: selectedRecipes.map(recipeSummary),
      }),
    }, 50000);
    return consolidateBatchShoppingList(batchCookingPlanSchema.parse(response.plan));
  },

  async save(configInput, planInput) {
    const config = batchCookingConfigSchema.parse(configInput);
    const plan = batchCookingPlanSchema.parse(planInput);
    const response = await api("/api/batch-cooking-plans", {
      method: "POST",
      body: JSON.stringify({ title: plan.title, config, plan }),
    });
    return storedBatchCookingPlanSchema.parse(response.plan);
  },

  async list() {
    const response = await api("/api/batch-cooking-plans", { method: "GET" });
    return response.plans.map((plan) => storedBatchCookingPlanSchema.parse(plan));
  },

  async remove(id) {
    await api(`/api/batch-cooking-plans?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  },
};
