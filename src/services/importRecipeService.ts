import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import { recipeSchema, type Recipe } from "@/models/recipe";
import type { AppLanguage } from "@/models/language";

export interface RecipeImportInput {
  url?: string;
  text?: string;
  imageDataUrl?: string;
  documentDataUrl?: string;
  language?: AppLanguage;
  functionalDiversity?: boolean;
}

const spanishVerbInfinitives: Array<[RegExp, string]> = [
  [/\b(corta|cortar|cort[aáeéiíoouú]s?|cortad)\b/giu, "cortar"],
  [/\b(pica|picar|picas|picad)\b/giu, "picar"],
  [/\b(lava|lavar|lavas|lavad)\b/giu, "lavar"],
  [/\b(pela|pelar|pelas|pelad)\b/giu, "pelar"],
  [/\b(mezcla|mezclar|mezclas|mezclad)\b/giu, "mezclar"],
  [/\b(remueve|remover|remueves|removed)\b/giu, "remover"],
  [/\b(añade|añadir|añades|añadid|agrega|agregar|agregas|agregad)\b/giu, "añadir"],
  [/\b(incorpora|incorporar|incorporas|incorporad)\b/giu, "incorporar"],
  [/\b(cocina|cocinar|cocinas|cocinad)\b/giu, "cocinar"],
  [/\b(calienta|calentar|calientas|calentad)\b/giu, "calentar"],
  [/\b(hierve|hervir|hierves|hervid)\b/giu, "hervir"],
  [/\b(hornea|hornear|horneas|hornead)\b/giu, "hornear"],
  [/\b(vierte|verter|viertes|vertid)\b/giu, "verter"],
  [/\b(coloca|colocar|colocas|colocad)\b/giu, "colocar"],
  [/\b(sirve|servir|sirves|servid)\b/giu, "servir"],
  [/\b(deja|dejar|dejas|dejad)\b/giu, "dejar"],
  [/\b(retira|retirar|retiras|retirad)\b/giu, "retirar"],
  [/\b(comprueba|comprobar|compruebas|comprobad)\b/giu, "comprobar"],
  [/\b(sazona|sazonar|sazonas|sazonad)\b/giu, "sazonar"],
  [/\b(bate|batir|bates|batid)\b/giu, "batir"],
  [/\b(amas[aá]|amasar|amasas|amasad)\b/giu, "amasar"],
];

export function normalizeTextForPictograms(value: string): string {
  return spanishVerbInfinitives.reduce((result, [pattern, infinitive]) => result.replace(pattern, infinitive), value);
}

export function normalizeRecipeForFunctionalDiversity(recipe: Recipe): Recipe {
  return {
    ...recipe,
    steps: recipe.steps.map((step) => ({
      ...step,
      instruction: normalizeTextForPictograms(step.instruction),
      text: normalizeTextForPictograms(step.text),
    })),
  };
}

export function shouldUseDirectImportApi(input: RecipeImportInput): boolean {
  if (input.documentDataUrl) return true;
  if (!input.url) return false;

  try {
    const host = new URL(input.url).hostname.replace(/^www\./, "").toLowerCase();
    return host === "youtu.be"
      || host.endsWith("youtube.com")
      || host.endsWith("instagram.com")
      || host.endsWith("facebook.com")
      || host === "fb.watch"
      || host.endsWith("fb.watch");
  } catch {
    return false;
  }
}

function shouldUseVercelFallback(message: string): boolean {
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

function normalizeIngredient(value: unknown) {
  if (typeof value === "string") {
    return { name: value.trim(), quantity: 0, unit: "", substitutions: [], budgetSubstitutions: [] };
  }

  const row = asRecord(value);
  return {
    name: asString(row.name) || asString(row.text),
    quantity: asNumber(row.quantity, 0),
    unit: asString(row.unit),
    substitutions: asStringArray(row.substitutions),
    budgetSubstitutions: asStringArray(row.budgetSubstitutions),
    baseQuantity: row.baseQuantity === undefined ? undefined : asNumber(row.baseQuantity, 0),
  };
}

function normalizeTool(value: unknown) {
  if (typeof value === "string") return { name: value.trim(), alternative: "" };
  const row = asRecord(value);
  return {
    name: asString(row.name),
    alternative: asString(row.alternative),
  };
}

function normalizeStep(value: unknown) {
  if (typeof value === "string") {
    const instruction = value.trim();
    return { title: "", instruction, text: instruction, timeMinutes: 0, visualCue: "", timerSeconds: 0, stepIngredients: [], beginnerTip: "", commonMistake: "", visualReference: "" };
  }

  const row = asRecord(value);
  const instruction = asString(row.instruction) || asString(row.text) || asString(row.action);
  return {
    title: asString(row.title),
    instruction,
    text: asString(row.text) || instruction,
    timeMinutes: asNumber(row.timeMinutes, asNumber(row.minutes, 0)),
    visualCue: asString(row.visualCue),
    timerSeconds: asNumber(row.timerSeconds, 0),
    stepIngredients: asStringArray(row.stepIngredients),
    beginnerTip: asString(row.beginnerTip),
    commonMistake: asString(row.commonMistake),
    visualReference: asString(row.visualReference),
    imageUrl: asString(row.imageUrl) || undefined,
  };
}

function normalizeBudget(value: unknown) {
  const row = asRecord(value);
  return {
    estimatedTotalEuros: asNumber(row.estimatedTotalEuros, 0),
    estimatedPerServingEuros: asNumber(row.estimatedPerServingEuros, 0),
    confidence: asString(row.confidence) || "Estimacion orientativa",
    savingTips: asStringArray(row.savingTips),
  };
}

function normalizeStudentShopping(value: unknown) {
  const row = asRecord(value);
  return {
    buyOnlyIfMissing: asStringArray(row.buyOnlyIfMissing),
    pantryBasics: asStringArray(row.pantryBasics),
    cheapSwaps: asStringArray(row.cheapSwaps),
  };
}

function normalizeBeginnerGuide(value: unknown) {
  const row = asRecord(value);
  return {
    level: asString(row.level) || "Nivel cero",
    techniques: asStringArray(row.techniques),
    safetyWarnings: asStringArray(row.safetyWarnings),
    weeklyCheapMenuIdeas: asStringArray(row.weeklyCheapMenuIdeas),
  };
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
    assumptions: asStringArray(raw.assumptions),
    kcal: asNumber(raw.kcal, 0),
    servings: Math.max(1, Math.round(asNumber(raw.servings, 2))),
    baseServings: raw.baseServings ? Math.max(1, Math.round(asNumber(raw.baseServings, 2))) : undefined,
    ingredients: asArray(raw.ingredients).map(normalizeIngredient).filter((ingredient) => ingredient.name),
    tools: asArray(raw.tools).map(normalizeTool).filter((tool) => tool.name),
    steps: asArray(raw.steps).map(normalizeStep).filter((step) => step.text),
    machineInstructions: raw.machineInstructions ?? raw.machine_instructions ?? [],
    keyPoints: {
      criticalTechniques: asStringArray(keyPoints.criticalTechniques),
      commonMistakes: asStringArray(keyPoints.commonMistakes),
      howToKnowItIsDone: asStringArray(keyPoints.howToKnowItIsDone),
    },
    budget: normalizeBudget(raw.budget),
    studentShopping: normalizeStudentShopping(raw.studentShopping),
    beginnerGuide: normalizeBeginnerGuide(raw.beginnerGuide),
    variations: asStringArray(raw.variations),
    imageUrl: asString(raw.imageUrl) || asString(raw.image_url) || undefined,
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
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  const response = await fetch("/api/import-recipe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new AppError(data?.error || "No se pudo importar la receta", `http/${response.status}`);
  }
  if (!data?.recipe) {
    throw new AppError(data?.error || "No se pudo interpretar la receta", "import/vercel-empty");
  }

  const recipe = normalizeRecipeJson(data.recipe);
  return input.functionalDiversity ? normalizeRecipeForFunctionalDiversity(recipe) : recipe;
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
    if (localJsonRecipe) return input.functionalDiversity ? normalizeRecipeForFunctionalDiversity(localJsonRecipe) : localJsonRecipe;
    if (shouldUseDirectImportApi(input)) return parseWithVercelApi(input);

    try {
      const { data, error } = await supabase.functions.invoke("import-recipe", { body: input });
      if (error) throw new AppError(await functionErrorMessage(error), "import/request", error);
      if (!data?.recipe) throw new AppError(data?.error || "No se pudo interpretar la receta", "import/empty");
      const recipe = normalizeRecipeJson(data.recipe);
      return input.functionalDiversity ? normalizeRecipeForFunctionalDiversity(recipe) : recipe;
    } catch (edgeError) {
      const message = edgeError instanceof AppError
        ? `${edgeError.message} ${edgeError.code ?? ""}`
        : edgeError instanceof Error ? edgeError.message : "";
      if (!shouldUseVercelFallback(message)) throw edgeError;
      return parseWithVercelApi(input);
    }
  }
}

export const importRecipeService = new ImportRecipeService();
