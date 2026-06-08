import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import type { Recipe } from "@/models/recipe";

export interface RecipeImportInput {
  url?: string;
  text?: string;
}

function shouldUseVercelFallback(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes("failed to send")
    || normalized.includes("edge function returned")
    || normalized.includes("proveedor de ia")
    || normalized.includes("json invalido")
    || normalized.includes("json inv");
}

async function parseWithVercelApi(input: RecipeImportInput): Promise<Recipe> {
  const response = await fetch("/api/import-recipe", {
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
    try {
      const { data, error } = await supabase.functions.invoke("import-recipe", { body: input });
      if (error) throw new AppError(await functionErrorMessage(error), "import/request", error);
      if (!data?.recipe) throw new AppError(data?.error || "No se pudo interpretar la receta", "import/empty");
      return data.recipe as Recipe;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!shouldUseVercelFallback(message)) throw error;
      return parseWithVercelApi(input);
    }
  }
}

export const importRecipeService = new ImportRecipeService();
