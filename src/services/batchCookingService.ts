import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import {
  batchCookingConfigSchema,
  batchCookingPlanSchema,
  storedBatchCookingPlanSchema,
  type BatchCookingConfig,
  type BatchCookingPlan,
  type StoredBatchCookingPlan,
} from "@/models/batchCooking";
import type { Recipe } from "@/models/recipe";
import { consolidateBatchShoppingList } from "@/models/batchCookingUtils";

async function token(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new AppError("Tu sesión ha caducado.", "auth/session-missing");
  return accessToken;
}

async function api<T>(path: string, init: RequestInit, timeoutMs = 20_000): Promise<T> {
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
      const error = data?.error;
      throw new AppError(typeof error === "string" ? error : error?.message || "No se pudo procesar la cocina semanal.", error?.code || `http/${response.status}`);
    }
    return data as T;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new AppError("La operación ha tardado demasiado. Inténtalo de nuevo.", "network/timeout");
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function recipeSummary(recipe: Recipe): string {
  return JSON.stringify({
    id: recipe.id,
    title: recipe.title,
    servings: recipe.servings,
    ingredients: recipe.ingredients.map(({ name, quantity, unit }) => ({ name, quantity, unit })),
    incomplete: recipe.importMetadata?.incompleteFields ?? [],
    source: recipe.source,
  }).slice(0, 2_000);
}

export const batchCookingService = {
  async generate(configInput: BatchCookingConfig, selectedRecipes: Recipe[]): Promise<BatchCookingPlan> {
    const config = batchCookingConfigSchema.parse(configInput);
    const response = await api<{ plan: unknown }>("/api/generate-batch-cooking", {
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
    }, 50_000);
    return consolidateBatchShoppingList(batchCookingPlanSchema.parse(response.plan));
  },

  async save(configInput: BatchCookingConfig, planInput: BatchCookingPlan): Promise<StoredBatchCookingPlan> {
    const config = batchCookingConfigSchema.parse(configInput);
    const plan = batchCookingPlanSchema.parse(planInput);
    const response = await api<{ plan: unknown }>("/api/batch-cooking-plans", {
      method: "POST",
      body: JSON.stringify({ title: plan.title, config, plan }),
    });
    return storedBatchCookingPlanSchema.parse(response.plan);
  },

  async list(): Promise<StoredBatchCookingPlan[]> {
    const response = await api<{ plans: unknown[] }>("/api/batch-cooking-plans", { method: "GET" });
    return response.plans.map((plan) => storedBatchCookingPlanSchema.parse(plan));
  },

  async remove(id: string): Promise<void> {
    await api(`/api/batch-cooking-plans?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  },
};
