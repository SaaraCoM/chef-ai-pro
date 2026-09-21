import { env, isConfigured } from "@/core/env";
import { AppError } from "@/core/errors";
import { supabase } from "@/integrations/supabase/client";
import { recipeSchema, type Recipe } from "@/models/recipe";
import type { RecipeRequest } from "@/models/recipeRequest";
import { normalizeMeasurementUnit } from "@/models/measurementUnit";

const GENERATION_TIMEOUT_MS = 58000;

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AppError("La IA esta tardando mas de lo normal. Intentalo de nuevo en unos segundos; no se ha guardado ninguna receta duplicada.", "ai/timeout", error);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

class RecipeTimingNormalizer {
  private readonly timerKeywords = [
    "espera", "esperar", "deja", "dejar", "reposa", "reposar", "descansa", "descansar",
    "hornea", "hornear", "cocina", "cocinar", "cuece", "cocer", "hierve", "hervir",
    "dora", "dorar", "saltea", "saltear", "sofrie", "sofreir", "sofríe", "sofreír",
    "frie", "freir", "fríe", "freír", "asa", "asar", "reduce", "reducir",
    "infusiona", "infusionar", "marina", "marinar", "hidrata", "hidratar",
    "enfria", "enfriar", "enfría", "refrigera", "refrigerar", "congela", "congelar",
    "fermenta", "fermentar", "leva", "levar", "precalienta", "precalentar",
    "durante",
  ];

  normalize(recipe: Recipe): Recipe {
    return {
      ...recipe,
      steps: recipe.steps.map((step) => {
        const currentTimer = this.readNonNegativeNumber(step.timerSeconds);
        const currentMinutes = this.readNonNegativeNumber(step.timeMinutes);
        const inferredSeconds = this.inferSeconds(step.text, currentMinutes);
        const timerSeconds = Math.max(currentTimer, inferredSeconds);

        return {
          ...step,
          timerSeconds,
          timeMinutes: currentMinutes <= 0 && timerSeconds > 0
            ? Math.max(1, Math.round(timerSeconds / 60))
            : step.timeMinutes,
        };
      }),
    };
  }

  private inferSeconds(text: string, timeMinutes: number): number {
    if (!this.needsTimer(text)) return 0;
    const secondsFromText = this.parseDurationSeconds(text);
    if (secondsFromText > 0) return secondsFromText;
    if (timeMinutes > 0) return Math.round(timeMinutes * 60);
    return 0;
  }

  private needsTimer(text: string): boolean {
    const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    for (const keyword of this.timerKeywords) {
      const cleanKeyword = keyword.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (normalized.includes(cleanKeyword)) return true;
    }
    return false;
  }

  private parseDurationSeconds(text: string): number {
    const normalized = text.toLowerCase().replace(",", ".");
    const range = normalized.match(/(\d+(?:\.\d+)?)\s*(?:-|a|–)\s*(\d+(?:\.\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h)\b/);
    if (range) return this.toSeconds(Number(range[2]), range[3]);

    const single = normalized.match(/(\d+(?:\.\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h)\b/);
    if (single) return this.toSeconds(Number(single[1]), single[2]);

    return 0;
  }

  private toSeconds(value: number, unit: string): number {
    if (!Number.isFinite(value) || value <= 0) return 0;
    if (unit.startsWith("hora") || unit === "h") return Math.round(value * 3600);
    if (unit.startsWith("seg") || unit === "s") return Math.round(value);
    return Math.round(value * 60);
  }

  private readNonNegativeNumber(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
  }
}

const recipeTimingNormalizer = new RecipeTimingNormalizer();

function normalizeRecipe(candidate: Recipe, req: RecipeRequest): Recipe {
  const adaptedCandidate = adaptRecipeCandidate(candidate, req);

  const validation = recipeSchema.safeParse(adaptedCandidate);
  if (!validation.success) {
    throw new AppError("La receta generada no cumple el esquema esperado.", "ai/schema", validation.error);
  }

  const recipe = recipeTimingNormalizer.normalize(validation.data);
  assertRecipeHasUsefulContent(recipe);
  recipe.baseServings = recipe.servings;
  recipe.fridgeContext = {
    prioritized: req.mode === "fridge" || req.prioritizeFridge !== false,
    availableIngredients: req.availableIngredients ?? [],
  };
  recipe.ingredients = recipe.ingredients.map((ingredient) => ({
    ...ingredient,
    baseQuantity: ingredient.quantity,
  }));
  return recipe;
}

export function assertRecipeHasUsefulContent(recipe: Recipe): void {
  const hasIngredient = recipe.ingredients.some((ingredient) => {
    const name = ingredient.name.trim().toLowerCase();
    return name.length > 0 && name !== "ingrediente";
  });
  const hasStep = recipe.steps.some((step) => {
    const text = step.text.trim().toLowerCase();
    return text.length >= 20 && text !== "prepara la receta siguiendo las cantidades indicadas.";
  });

  if (!hasIngredient || !hasStep) {
    throw new AppError(
      "La IA devolvio una receta incompleta. Prueba de nuevo con una peticion un poco mas concreta.",
      "ai/incomplete-recipe",
      { hasIngredient, hasStep },
    );
  }
}

function adaptRecipeCandidate(candidate: Recipe, req: RecipeRequest): Recipe {
  const source = candidate as Recipe & Record<string, unknown>;
  const servings = Number(source.servings) > 0 ? Number(source.servings) : req.servings;
  const steps = Array.isArray(source.steps)
    ? source.steps.map((step, index) => {
      const row = step as Record<string, unknown>;
      const instruction = typeof row.instruction === "string" && row.instruction.trim()
        ? row.instruction
        : typeof row.text === "string" && row.text.trim()
          ? row.text
          : "Continua con la preparacion siguiendo las cantidades indicadas.";
      return {
        ...row,
        title: typeof row.title === "string" && row.title.trim() ? row.title : `Paso ${index + 1}`,
        instruction,
        text: typeof row.text === "string" && row.text.trim() ? row.text : instruction,
      };
    })
    : [];

  return {
    ...source,
    servings,
    steps,
    machineInstructions: source.machineInstructions ?? source.machine_instructions ?? [],
    kcal: Number(source.kcal) >= 0 ? Number(source.kcal) : 0,
  } as Recipe;
}

class GeminiRecipeAIService {
  private readonly inFlightRequests = new Map<string, Promise<Recipe>>();

  async generateRecipe(req: RecipeRequest): Promise<Recipe> {
    if (!isConfigured) {
      throw new AppError(
        "Supabase no esta configurado. Revisa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY o VITE_SUPABASE_ANON_KEY en Vercel.",
        "ai/supabase-config",
        { hasUrl: !!env.supabaseUrl, hasAnonKey: !!env.supabaseAnonKey },
      );
    }

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.access_token) {
      throw new AppError("Inicia sesion para generar recetas.", "ai/auth");
    }

    const requestKey = this.requestKey(req, sessionData.session.user?.id ?? "anonymous");
    const existing = this.inFlightRequests.get(requestKey);
    if (existing) return existing;

    const promise = this.generateRecipeOnce(req, sessionData.session.access_token);
    this.inFlightRequests.set(requestKey, promise);
    try {
      return await promise;
    } finally {
      this.inFlightRequests.delete(requestKey);
    }
  }

  private async generateRecipeOnce(req: RecipeRequest, accessToken: string): Promise<Recipe> {
    try {
      const recipe = await this.generateWithVercelApi(req, accessToken);
      return this.withoutPersistenceId(this.withValidImageUrl(recipe));
    } catch (vercelError) {
      throw new AppError(
        this.errorText(vercelError),
        "ai/generation-failed",
        { vercelError },
      );
    }
  }

  private requestKey(req: RecipeRequest, userId: string): string {
    return JSON.stringify({
      userId,
      mode: req.mode === "fridge" ? "fridge" : "classic",
      mainIngredient: this.cleanKeyText(req.mainIngredient),
      desiredDish: this.cleanKeyText(req.desiredDish),
      recipeDetails: this.cleanKeyText(req.recipeDetails),
      supermarket: this.cleanKeyText(req.supermarket),
      servings: Number(req.servings ?? 2) || 2,
      measurementUnit: normalizeMeasurementUnit(req.measurementUnit),
      availableTools: this.cleanKeyArray(req.availableTools),
      unavailableTools: this.cleanKeyArray(req.unavailableTools),
      avoidedTools: this.cleanKeyArray(req.avoidedTools),
      dietaryRestrictions: this.cleanKeyArray(req.dietaryRestrictions),
      availableIngredients: this.cleanKeyArray(req.availableIngredients),
      prioritizeFridge: req.prioritizeFridge !== false,
      mealType: req.mealType,
      language: req.language,
    });
  }

  private cleanKeyText(value: unknown): string {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  }

  private cleanKeyArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    const unique = new Set<string>();
    for (const item of value) {
      const normalized = this.cleanKeyText(item);
      if (normalized) unique.add(normalized);
    }
    return Array.from(unique).sort();
  }

  private withValidImageUrl(recipe: Recipe): Recipe {
    if (!recipe.imageUrl || this.isRenderableImageUrl(recipe.imageUrl)) return recipe;
    return { ...recipe, imageUrl: undefined };
  }

  private isRenderableImageUrl(value: string | undefined): boolean {
    if (!value) return false;
    const clean = value.trim();
    return clean.startsWith("http://")
      || clean.startsWith("https://")
      || clean.startsWith("data:image/")
      || clean.startsWith("blob:")
      || clean.startsWith("/");
  }

  private withoutPersistenceId(recipe: Recipe): Recipe {
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = recipe;
    return rest;
  }

  private async generateWithVercelApi(req: RecipeRequest, accessToken: string): Promise<Recipe> {
    const response = await fetchWithTimeout(
      "/api/generate-recipe",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...req,
          aiProvider: "auto",
        }),
      },
      GENERATION_TIMEOUT_MS,
    );

    const rawBody = await response.text().catch(() => "");
    const data = this.parseJsonBody(rawBody);
    if (data?.ok === false || data?.error) {
      throw new AppError(this.friendlyGenerationMessage(this.extractApiErrorMessage(data), data), "ai/vercel-api", data);
    }
    if (!response.ok) {
      throw new AppError(
        this.friendlyGenerationMessage(
          rawBody || `Vercel devolvio HTTP ${response.status}`,
          { status: response.status, body: rawBody.slice(0, 500) },
        ),
        "ai/vercel-api",
        { status: response.status, body: rawBody },
      );
    }
    const recipe = this.extractRecipeFromApiResponse(data);
    if (!recipe) {
      throw new AppError("Respuesta vacia de la IA", "ai/empty");
    }

    return normalizeRecipe(recipe as Recipe, req);
  }

  private extractRecipeFromApiResponse(data: Record<string, unknown> | null): unknown {
    if (!data) return null;
    if (data.recipe) return data.recipe;
    const payload = data.data;
    if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      const row = payload as { recipe?: unknown; machineInstructions?: unknown; machine_instructions?: unknown };
      if (row.recipe && typeof row.recipe === "object" && !Array.isArray(row.recipe)) {
        const recipe = row.recipe as Record<string, unknown>;
        return {
          ...recipe,
          machineInstructions: recipe.machineInstructions
            ?? row.machineInstructions
            ?? row.machine_instructions
            ?? [],
        };
      }
      return row.recipe ?? null;
    }
    return null;
  }

  private extractApiErrorMessage(data: Record<string, unknown> | null): unknown {
    if (!data) return "No se pudo generar la receta.";
    const error = data.error;
    if (typeof error === "string") return error;
    if (error && typeof error === "object" && !Array.isArray(error)) {
      const row = error as { code?: unknown; message?: unknown; user_message?: unknown };
      if (typeof row.user_message === "string" && row.user_message.trim()) return row.user_message;
      if (typeof row.code === "string" && row.code.trim()) return row.code;
      const message = row.message;
      if (typeof message === "string" && message.trim()) return message;
    }
    const message = data.message;
    return typeof message === "string" && message.trim() ? message : "No se pudo generar la receta.";
  }

  private parseJsonBody(text: string): Record<string, unknown> | null {
    if (!text.trim()) return null;
    try {
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : null;
    } catch {
      return null;
    }
  }

  private isDailyQuotaText(text: string): boolean {
    return text.includes("limite diario gratuito")
      || text.includes("límite diario gratuito")
      || text.includes("hasta 4 recetas al dia")
      || text.includes("hasta 4 recetas al día")
      || text.includes("recipes_generated_today");
  }

  private isEdgeBodyFailure(message: string, status?: number): boolean {
    const text = message.toLowerCase();
    return status === 400 && (text.includes("body inval") || text.includes("body invá") || text.includes("body vac"));
  }

  private friendlyGenerationMessage(message: unknown, details?: unknown): string {
    const text = `${String(message ?? "")} ${this.safeDetails(details)}`.toLowerCase();
    if (text.includes("ai_provider_auth")) {
      return "La IA no esta bien configurada en el servidor. Revisa VERCEL_AI_API y GEMINI_API_KEY en Vercel.";
    }
    if (text.includes("ai_provider_bad_request")) {
      return "El proveedor de IA no acepto la solicitud. Revisa el modelo configurado en Vercel y vuelve a desplegar.";
    }
    if (text.includes("ai_provider_model_not_found")) {
      return "El modelo de IA configurado no esta disponible. Cambia el modelo en Vercel y vuelve a desplegar.";
    }
    if (text.includes("ai_provider_unavailable") || text.includes("ai_provider_error")) {
      return "Los proveedores de IA no estan disponibles temporalmente. Intentalo de nuevo en unos minutos.";
    }
    if (text.includes("ai_recipe_generation_timeout")) {
      return "La IA tardo demasiado en responder. Intentalo de nuevo en unos minutos.";
    }
    if (text.includes("ai_provider_rate_limited")) {
      return "El proveedor de IA ha limitado temporalmente las solicitudes. Espera unos minutos o cambia el modelo principal.";
    }
    if (text.includes("rate_limit_exceeded")) {
      return "Hay demasiadas solicitudes en este momento. Espera unos segundos y vuelve a intentarlo.";
    }
    if (text.includes("daily_quota_exceeded")) {
      return "Has alcanzado el límite diario de 10 recetas. Vuelve mañana para seguir cocinando.";
    }
    if (text.includes("ai_invalid_output")) {
      return "La IA devolvio una receta incompleta o con formato invalido. Prueba de nuevo con una peticion mas concreta.";
    }
    if (this.isVercelGatewayRateLimitText(text)) {
      return "Vercel AI Gateway ha limitado temporalmente este modelo. Si el fallback de Gemini tambien falla, espera unos minutos o cambia el modelo/configura creditos en Vercel.";
    }
    if (text.includes("provider status 503") || text.includes("status 503") || text.includes("saturado")) {
      return "Gemini esta saturado temporalmente. Espera unos segundos e intentalo de nuevo.";
    }
    if (text.includes("provider status 429") || text.includes("demasiadas solicitudes")) {
      return "Demasiadas solicitudes a Gemini. Espera un momento e intentalo de nuevo.";
    }
    if (text.includes("json invalido") || text.includes("json incompleto") || text.includes("receta incompleta")) {
      return "La IA devolvio una receta incompleta. He reforzado el reintento automatico; prueba de nuevo con una peticion un poco mas concreta.";
    }
    if (text.includes("faltan variables de supabase")) {
      return "Faltan variables de Supabase en Vercel. Revisa SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y la clave publica.";
    }
    if (text.includes("missing gemini_api_key") || text.includes("falta gemini_api_key")) {
      return "Falta GEMINI_API_KEY en el backend. Configurala en Supabase y Vercel si usas el fallback.";
    }
    if (text.includes("<!doctype") || text.includes("<html")) {
      return "La ruta /api/generate-recipe esta devolviendo HTML en vez de JSON. Revisa el despliegue de Vercel y sus rewrites.";
    }
    if (text.includes("vercel devolvio http")) {
      return String(message);
    }
    if (typeof message === "string" && message.trim()) return message.trim();
    return "No se pudo generar la receta.";
  }

  private isVercelGatewayRateLimitText(text: string): boolean {
    return text.includes("free tier")
      || text.includes("rate-limited")
      || text.includes("rate limited")
      || text.includes("paid credits")
      || text.includes("top-up")
      || text.includes("too many requests")
      || text.includes("quota");
  }

  private errorText(error: unknown): string {
    if (error instanceof AppError) return error.message;
    if (error instanceof Error) return error.message;
    return String(error);
  }

  private safeDetails(value: unknown): string {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
}

export const geminiRecipeAIService = new GeminiRecipeAIService();
