import { supabase } from "@/integrations/supabase/client";
import { apiUrl, isCapacitorNative } from "@/core/env";
import { AppError } from "@/core/errors";
import { recipeSchema, type Recipe } from "@/models/recipe";

export interface RecipeImportInput {
  url?: string;
  text?: string;
  fileDataUrl?: string;
  fileName?: string;
  mimeType?: string;
}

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

function normalizeRecipeJson(candidate: unknown): Recipe {
  const row = asRecord(candidate);
  const raw = asRecord(row.data ?? row.recipe ?? candidate);
  const summary = asRecord(raw.summary);
  const keyPoints = asRecord(raw.keyPoints);

  return recipeSchema.parse({
    ...raw,
    title: asString(raw.title) || asString(row.title) || "Receta importada",
    summary: {
      whatItIs: asString(summary.whatItIs) || asString(raw.description),
      difficulty: asString(summary.difficulty) || asString(raw.difficulty) || "Facil",
      estimatedTimeMinutes: asNumber(summary.estimatedTimeMinutes, asNumber(raw.total_time, 0)),
    },
    assumptions: asArray(raw.assumptions).filter((item) => typeof item === "string"),
    kcal: asNumber(raw.kcal, 0),
    servings: Math.max(1, Math.round(asNumber(raw.servings, 2))),
    baseServings: raw.baseServings ? Math.max(1, Math.round(asNumber(raw.baseServings, 2))) : undefined,
    ingredients: asArray(raw.ingredients),
    tools: asArray(raw.tools),
    steps: asArray(raw.steps),
    keyPoints: {
      criticalTechniques: asArray(keyPoints.criticalTechniques).filter((item) => typeof item === "string"),
      commonMistakes: asArray(keyPoints.commonMistakes).filter((item) => typeof item === "string"),
      howToKnowItIsDone: asArray(keyPoints.howToKnowItIsDone).filter((item) => typeof item === "string"),
    },
    variations: asArray(raw.variations).filter((item) => typeof item === "string"),
    source: raw.source === "generated" || raw.source === "batch_cooking" || raw.source === "manual" ? raw.source : "imported",
    sourceUrl: asString(raw.sourceUrl) || asString(raw.source_url) || undefined,
    importedAt: asString(raw.importedAt) || new Date().toISOString(),
  });
}

function parseRecipeJsonText(text: string | undefined): Recipe | null {
  const trimmed = text?.trim();
  if (!trimmed || !trimmed.startsWith("{")) return null;

  try {
    return normalizeRecipeJson(JSON.parse(trimmed));
  } catch {
    return null;
  }
}

async function parseWithVercelApi(input: RecipeImportInput): Promise<Recipe> {
  const response = await fetch(apiUrl("/api/import-recipe"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new AppError(data?.error || "No se pudo importar la receta", "import/vercel-api");
  }
  if (!data?.recipe) {
    throw new AppError(data?.error || "No se pudo interpretar la receta", "import/vercel-empty");
  }

  return data.recipe as Recipe;
}

async function functionErrorMessage(error: unknown): Promise<string> {
  const context = error && typeof error === "object" && "context" in error
    ? (error as { context?: unknown }).context
    : null;

  if (context && typeof context === "object" && "json" in context && typeof (context as { json?: unknown }).json === "function") {
    try {
      const body = await (context as { json: () => Promise<unknown> }).json();
      if (body && typeof body === "object" && "error" in body && typeof (body as { error?: unknown }).error === "string") {
        return (body as { error: string }).error;
      }
    } catch {
      // Fall back to the SDK error message below.
    }
  }

  return error instanceof Error ? error.message : "No se pudo importar la receta";
}

export class ImportRecipeService {
  async parse(input: RecipeImportInput): Promise<Recipe> {
    const localJsonRecipe = parseRecipeJsonText(input.text);
    if (localJsonRecipe) return localJsonRecipe;

    // Multimodal imports (photo/PDF) and native Capacitor go directly to Vercel API.
    if (input.fileDataUrl || isCapacitorNative()) {
      return parseWithVercelApi(input);
    }

    try {
      const { data, error } = await supabase.functions.invoke("import-recipe", { body: input });
      if (error) throw new AppError(await functionErrorMessage(error), "import/request", error);
      if (!data?.recipe) throw new AppError(data?.error || "No se pudo interpretar la receta", "import/empty");
      return data.recipe as Recipe;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!(error instanceof TypeError) && !shouldUseVercelFallback(message)) throw error;
      return parseWithVercelApi(input);
    }
  }
}

export const importRecipeService = new ImportRecipeService();
