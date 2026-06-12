import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";

export interface BatchRecipeRef {
  title: string;
  servings: number;
  mainIngredients: string[];
  cookMinutes: number;
  notes?: string;
}

export interface BatchShoppingItem {
  name: string;
  quantity: number;
  unit: string;
}

export interface BatchCookingStep {
  step: number;
  action: string;
  timeMinutes: number;
  parallelWith?: string[];
}

export interface BatchCookingPlan {
  title: string;
  summary: string;
  totalTimeMinutes: number;
  servingsTotal: number;
  recipes: BatchRecipeRef[];
  shoppingList: BatchShoppingItem[];
  cookingOrder: BatchCookingStep[];
  storageTips: string[];
}

export type BatchCookingMode = "generate" | "consolidate";

export interface BatchCookingInput {
  mode: BatchCookingMode;
  servings?: number;
  meals?: number;
  restrictions?: string[];
  tools?: string[];
  preferences?: string;
  existingRecipes?: string[];
}

const BATCH_TIMEOUT_MS = 30000;
const BATCH_MEMORY_CACHE_MS = 10 * 60 * 1000;

class BatchCookingRequestKeyBuilder {
  build(input: BatchCookingInput): string {
    return JSON.stringify({
      mode: input.mode === "consolidate" ? "consolidate" : "generate",
      servings: Number(input.servings ?? 2) || 2,
      meals: Number(input.meals ?? 8) || 8,
      restrictions: this.cleanArray(input.restrictions),
      tools: this.cleanArray(input.tools),
      preferences: this.cleanText(input.preferences),
      existingRecipes: this.cleanArray(input.existingRecipes),
    });
  }

  private cleanText(value: unknown): string {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  }

  private cleanArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    const unique = new Set<string>();
    for (const item of value) {
      const normalized = this.cleanText(item);
      if (normalized) unique.add(normalized);
    }
    return Array.from(unique).sort();
  }
}

class BatchCookingMemoryCache {
  private readonly rows = new Map<string, { plan: BatchCookingPlan; expiresAt: number }>();

  get(key: string): BatchCookingPlan | null {
    const row = this.rows.get(key);
    if (!row) return null;
    if (row.expiresAt <= Date.now()) {
      this.rows.delete(key);
      return null;
    }
    return row.plan;
  }

  set(key: string, plan: BatchCookingPlan): void {
    this.rows.set(key, { plan, expiresAt: Date.now() + BATCH_MEMORY_CACHE_MS });
  }
}

function shouldUseSecondaryFallback(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes("failed to send")
    || normalized.includes("failed to fetch")
    || normalized.includes("network")
    || normalized.includes("timeout")
    || normalized.includes("ai gateway")
    || normalized.includes("gateway")
    || normalized.includes("503")
    || normalized.includes("502")
    || normalized.includes("500")
    || normalized.includes("edge function returned")
    || normalized.includes("body inval")
    || normalized.includes("body vac")
    || normalized.includes("proveedor de ia")
    || normalized.includes("json invalido")
    || normalized.includes("json inv");
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asStringArray(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  return asArray(value).map(asString).filter(Boolean);
}

function normalizePlan(candidate: unknown): BatchCookingPlan {
  const row = asRecord(candidate);
  const recipes = asArray(row.recipes).map((item) => {
    const recipe = asRecord(item);
    return {
      title: asString(recipe.title),
      servings: asNumber(recipe.servings, 1),
      mainIngredients: asStringArray(recipe.mainIngredients),
      cookMinutes: asNumber(recipe.cookMinutes, 0),
      notes: asString(recipe.notes),
    };
  }).filter((recipe) => recipe.title);

  const shoppingList = asArray(row.shoppingList).map((item) => {
    const shoppingItem = asRecord(item);
    return {
      name: asString(shoppingItem.name),
      quantity: asNumber(shoppingItem.quantity, 0),
      unit: asString(shoppingItem.unit),
    };
  }).filter((item) => item.name);

  const cookingOrder = asArray(row.cookingOrder).map((item, index) => {
    const step = asRecord(item);
    return {
      step: asNumber(step.step, index + 1),
      action: asString(step.action),
      timeMinutes: asNumber(step.timeMinutes, 0),
      parallelWith: asStringArray(step.parallelWith),
    };
  }).filter((step) => step.action);

  return {
    title: asString(row.title) || "Plan de batch cooking",
    summary: asString(row.summary),
    totalTimeMinutes: asNumber(row.totalTimeMinutes, cookingOrder.reduce((sum, step) => sum + step.timeMinutes, 0)),
    servingsTotal: asNumber(row.servingsTotal, recipes.reduce((sum, recipe) => sum + recipe.servings, 0)),
    recipes,
    shoppingList,
    cookingOrder,
    storageTips: asStringArray(row.storageTips),
  };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      reject(new AppError("La IA esta tardando demasiado en generar el batch cooking.", "ai/timeout"));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function generateWithVercelApi(input: BatchCookingInput): Promise<BatchCookingPlan> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new AppError("Sesion no valida", "auth/session");

  const response = await fetch("/api/generate-batch-cooking", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new AppError(data?.error || "Error al generar el plan", `http/${response.status}`);
  }
  if (!data?.plan) {
    throw new AppError(data?.error || "Respuesta vacia", "ai/vercel-empty");
  }

  return normalizePlan(data.plan);
}

class BatchCookingService {
  private readonly keyBuilder = new BatchCookingRequestKeyBuilder();
  private readonly memoryCache = new BatchCookingMemoryCache();
  private readonly inFlightRequests = new Map<string, Promise<BatchCookingPlan>>();

  async generate(input: BatchCookingInput): Promise<BatchCookingPlan> {
    const key = this.keyBuilder.build(input);
    const cached = this.memoryCache.get(key);
    if (cached) return cached;

    const inFlight = this.inFlightRequests.get(key);
    if (inFlight) return inFlight;

    const promise = this.generateOnce(input, key);
    this.inFlightRequests.set(key, promise);
    try {
      return await promise;
    } finally {
      this.inFlightRequests.delete(key);
    }
  }

  private async generateOnce(input: BatchCookingInput, key: string): Promise<BatchCookingPlan> {
    try {
      const { data, error } = await withTimeout(
        supabase.functions.invoke("generate-batch-cooking", { body: input }),
        BATCH_TIMEOUT_MS,
      );
      if (error) throw new AppError(error.message || "Error al generar el plan", "ai/request", error);
      if (!data?.plan) throw new AppError(data?.error || "Respuesta vacia", "ai/empty");
      const plan = normalizePlan(data.plan);
      this.memoryCache.set(key, plan);
      return plan;
    } catch (error) {
      const message = error instanceof AppError
        ? `${error.message} ${error.code ?? ""}`
        : error instanceof Error ? error.message : "";
      if (!shouldUseSecondaryFallback(message)) throw error;
      const plan = await withTimeout(generateWithVercelApi(input), BATCH_TIMEOUT_MS);
      this.memoryCache.set(key, plan);
      return plan;
    }
  }
}

export const batchCookingService = new BatchCookingService();
