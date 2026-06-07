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

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      reject(new AppError("La IA está tardando demasiado en generar el batch cooking.", "ai/timeout"));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export const batchCookingService = {
  async generate(input: BatchCookingInput): Promise<BatchCookingPlan> {
    const { data, error } = await withTimeout(
      supabase.functions.invoke("generate-batch-cooking", { body: input }),
      BATCH_TIMEOUT_MS,
    );
    if (error) throw new AppError(error.message || "Error al generar el plan", "ai/request", error);
    if (!data?.plan) throw new AppError(data?.error || "Respuesta vacía", "ai/empty");
    return data.plan as BatchCookingPlan;
  },
};
