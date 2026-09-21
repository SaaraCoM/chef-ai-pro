export const DAILY_RECIPE_LIMIT = 10;
export const DAILY_RECIPE_MESSAGE = "Has alcanzado el límite diario de 10 recetas. Vuelve mañana para seguir cocinando.";

interface QuotaClient {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>;
}

export class RecipeQuotaError extends Error {
  constructor(public readonly code: "DAILY_QUOTA_EXCEEDED" | "QUOTA_UNAVAILABLE") {
    super(code === "DAILY_QUOTA_EXCEEDED" ? DAILY_RECIPE_MESSAGE : "No se pudo comprobar el límite diario. Inténtalo de nuevo más tarde.");
  }
  get status(): number { return this.code === "DAILY_QUOTA_EXCEEDED" ? 429 : 503; }
}

// Both runtimes use the same database clock and atomic policy. No client plan is trusted.
export async function recipeQuota(admin: QuotaClient, userId: string, consume = false, amount = 1, fridge = false): Promise<void> {
  const { data, error } = await admin.rpc("apply_recipe_daily_quota", {
    _user_id: userId, _consume: consume, _amount: amount, _fridge: fridge,
  });
  if (error || !data || typeof data !== "object" || !("allowed" in data) || typeof data.allowed !== "boolean") {
    throw new RecipeQuotaError("QUOTA_UNAVAILABLE");
  }
  if (!data.allowed) throw new RecipeQuotaError("DAILY_QUOTA_EXCEEDED");
}
