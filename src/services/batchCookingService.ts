import { supabase } from "@/integrations/supabase/client";
import { apiUrl, isCapacitorNative } from "@/core/env";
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

function shouldUseVercelFallback(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes("failed to fetch")
    || normalized.includes("load failed")
    || normalized.includes("networkerror")
    || normalized.includes("failed to send")
    || normalized.includes("edge function returned")
    || normalized.includes("proveedor de ia")
    || normalized.includes("json invalido")
    || normalized.includes("json inv");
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

  const response = await fetch(apiUrl("/api/generate-batch-cooking"), {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new AppError(data?.error || "Error al generar el plan", "ai/vercel-api");
  }
  if (!data?.plan) {
    throw new AppError(data?.error || "Respuesta vacia", "ai/vercel-empty");
  }

  return data.plan as BatchCookingPlan;
}

export const batchCookingService = {
  async generate(input: BatchCookingInput): Promise<BatchCookingPlan> {
    if (isCapacitorNative()) {
      return generateWithVercelApi(input);
    }
    try {
      const { data, error } = await withTimeout(
        supabase.functions.invoke("generate-batch-cooking", { body: input }),
        BATCH_TIMEOUT_MS,
      );
      if (error) throw new AppError(error.message || "Error al generar el plan", "ai/request", error);
      if (!data?.plan) throw new AppError(data?.error || "Respuesta vacia", "ai/empty");
      return data.plan as BatchCookingPlan;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!(error instanceof TypeError) && !shouldUseVercelFallback(message)) throw error;
      return generateWithVercelApi(input);
    }
  },
};
