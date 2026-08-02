import { guardCors } from "../server/cors.js";
import { createGateway, gateway, generateText } from "ai";
import { createClient } from "@supabase/supabase-js";
import { AiGatewayEnvironment } from "../server/aiGatewayEnv.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "../server/supabaseEnv.js";
import { assertUserRateLimit, retryAfterForRateLimit, sourceForRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizePositiveInteger, sanitizeText, sanitizeTextArray } from "../server/inputSanitizer.js";
import { hasPremiumEntitlement } from "../server/entitlements.js";
import { CulinaryDetailsValidator } from "../server/culinaryPromptGuard.js";
import { AiProviderCircuitBreaker } from "../server/aiProviderCircuitBreaker.js";
import { hasThermomixTool, normalizeKitchenToolList } from "../src/models/kitchenToolNormalizer.js";
import { buildRecipeGenerationMode, type RecipeGenerationMode } from "../src/models/recipeGenerationMode.js";
import { normalizeMachineInstructions } from "../src/models/machineInstruction.js";
import { getLanguagePromptName, normalizeAppLanguage, type AppLanguage } from "../src/models/language.js";
import { getMeasurementUnitPrompt, normalizeMeasurementUnit, type MeasurementUnit } from "../src/models/measurementUnit.js";

type RecipeMode = "classic" | "fridge";
type JsonRecord = Record<string, unknown>;
type RecipeProviderName = "vercel-ai-gateway" | "gemini";

interface RecipeProviderResult {
  recipe: unknown;
  provider: RecipeProviderName;
  model: string;
}

interface RecipeGenerationResult extends RecipeProviderResult {
  fallbackUsed: boolean;
}

interface ProviderAttemptTrace {
  provider: RecipeProviderName;
  stage: string;
  durationMs: number;
  errorCode: string;
  message: string;
  retryable: boolean;
}

class AiRecipeGenerationError extends Error {
  readonly code: string;
  readonly userMessage: string;
  readonly provider: RecipeProviderName | null;
  readonly retryable: boolean;
  readonly httpStatus: number;
  readonly attempts: ProviderAttemptTrace[];

  constructor(attempts: ProviderAttemptTrace[]) {
    const code = AiRecipeGenerationError.codeFor(attempts);
    const userMessage = AiRecipeGenerationError.userMessageFor(code, attempts);
    super(userMessage);
    this.name = "AiRecipeGenerationError";
    this.code = code;
    this.userMessage = userMessage;
    this.provider = attempts.length > 0 ? attempts[attempts.length - 1].provider : null;
    this.retryable = attempts.some((attempt) => attempt.retryable);
    this.httpStatus = AiRecipeGenerationError.statusFor(code);
    this.attempts = attempts;
  }

  private static codeFor(attempts: ProviderAttemptTrace[]): string {
    if (attempts.some((attempt) => attempt.errorCode === "AI_PROVIDER_AUTH")) return "AI_PROVIDER_AUTH";
    if (attempts.some((attempt) => attempt.errorCode === "AI_PROVIDER_BAD_REQUEST")) return "AI_PROVIDER_BAD_REQUEST";
    if (attempts.some((attempt) => attempt.errorCode === "AI_PROVIDER_MODEL_NOT_FOUND")) return "AI_PROVIDER_MODEL_NOT_FOUND";
    if (attempts.every((attempt) => attempt.errorCode === "AI_PROVIDER_RATE_LIMITED")) return "AI_PROVIDER_RATE_LIMITED";
    if (attempts.every((attempt) => attempt.errorCode === "AI_RECIPE_GENERATION_TIMEOUT")) return "AI_RECIPE_GENERATION_TIMEOUT";
    if (attempts.some((attempt) => attempt.errorCode === "AI_INVALID_OUTPUT")) return "AI_INVALID_OUTPUT";
    if (attempts.some((attempt) => attempt.errorCode === "AI_PROVIDER_RATE_LIMITED")) return "AI_PROVIDER_RATE_LIMITED";
    if (attempts.some((attempt) => attempt.errorCode === "AI_RECIPE_GENERATION_TIMEOUT")) return "AI_RECIPE_GENERATION_TIMEOUT";
    if (attempts.some((attempt) => attempt.errorCode === "AI_PROVIDER_UNAVAILABLE")) return "AI_PROVIDER_UNAVAILABLE";
    return "AI_PROVIDER_ERROR";
  }

  private static statusFor(code: string): number {
    if (code === "AI_PROVIDER_RATE_LIMITED") return 429;
    if (code === "AI_INVALID_OUTPUT") return 502;
    if (code === "AI_RECIPE_GENERATION_TIMEOUT") return 503;
    if (code === "AI_PROVIDER_AUTH") return 503;
    if (code === "AI_PROVIDER_UNAVAILABLE") return 503;
    if (code === "AI_PROVIDER_BAD_REQUEST") return 502;
    if (code === "AI_PROVIDER_MODEL_NOT_FOUND") return 502;
    return 502;
  }

  private static userMessageFor(code: string, attempts: ProviderAttemptTrace[]): string {
    if (code === "AI_PROVIDER_AUTH") {
      return "La IA no esta bien configurada en el servidor. Revisa las claves de Vercel AI Gateway y Gemini.";
    }
    if (code === "AI_PROVIDER_BAD_REQUEST") {
      return "El proveedor de IA no acepto la solicitud. Revisa el modelo configurado y la respuesta esperada.";
    }
    if (code === "AI_PROVIDER_MODEL_NOT_FOUND") {
      return "El modelo de IA configurado no esta disponible en el proveedor. Cambia el modelo y vuelve a desplegar.";
    }
    if (code === "AI_PROVIDER_UNAVAILABLE") {
      return "Los proveedores de IA no estan disponibles temporalmente. Intentalo de nuevo en unos minutos.";
    }
    if (code === "AI_PROVIDER_RATE_LIMITED") {
      return "El proveedor de IA ha limitado temporalmente las solicitudes. Espera unos minutos o cambia el modelo principal.";
    }
    if (code === "AI_RECIPE_GENERATION_TIMEOUT") {
      return "La IA tardo demasiado en responder. Intentalo de nuevo en unos minutos.";
    }
    if (code === "AI_INVALID_OUTPUT") {
      return "La IA devolvio una receta incompleta o con formato invalido. Prueba de nuevo con una peticion mas concreta.";
    }
    return "No se pudo generar la receta con los proveedores de IA disponibles. Intentalo de nuevo en unos minutos.";
  }
}

class RecipeGenerationTimeoutConfig {
  totalBudgetMs(): number {
    return this.readMilliseconds("RECIPE_GENERATION_TOTAL_BUDGET_MS", 56000, 30000, 57000);
  }

  aiGatewayMs(): number {
    return this.readMilliseconds("AI_GATEWAY_TIMEOUT_MS", 18000, 8000, 28000);
  }

  aiGatewayRepairMs(): number {
    return this.readMilliseconds("AI_GATEWAY_REPAIR_TIMEOUT_MS", 5000, 3000, 8000);
  }

  geminiMs(): number {
    return this.readMilliseconds("GEMINI_RECIPE_TIMEOUT_MS", 14000, 5000, 18000);
  }

  maxOutputTokens(): number {
    return this.readMilliseconds("RECIPE_MAX_OUTPUT_TOKENS", 2200, 1200, 3200);
  }

  repairMaxOutputTokens(): number {
    return this.readMilliseconds("RECIPE_REPAIR_MAX_OUTPUT_TOKENS", 1500, 900, 2400);
  }

  private readMilliseconds(name: string, fallback: number, min: number, max: number): number {
    const parsed = Number(process.env[name]);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.round(parsed)));
  }
}

class RecipeGenerationBudget {
  private readonly startedAt = Date.now();
  private readonly reserveMs = 3500;

  constructor(private readonly totalMs: number) {}

  elapsedMs(): number {
    return Date.now() - this.startedAt;
  }

  remainingMs(): number {
    return Math.max(0, this.totalMs - this.elapsedMs());
  }

  canStart(minimumMs: number): boolean {
    return this.remainingMs() - this.reserveMs >= minimumMs;
  }

  timeoutMs(label: string, desiredMs: number, minimumMs: number): number {
    const availableMs = this.remainingMs() - this.reserveMs;
    if (availableMs < minimumMs) {
      throw new Error(`La IA esta tardando demasiado. No queda tiempo seguro para ${label} sin superar el limite de Vercel.`);
    }
    return Math.max(minimumMs, Math.min(desiredMs, availableMs));
  }
}

class RecipeGenerationLogger {
  constructor(private readonly requestId: string) {}

  info(event: string, fields: JsonRecord = {}): void {
    console.info("generate-recipe", {
      event,
      requestId: this.requestId,
      ...fields,
    });
  }

  error(event: string, error: unknown, fields: JsonRecord = {}): void {
    console.error("generate-recipe", {
      event,
      requestId: this.requestId,
      error: error instanceof Error ? error.message : String(error),
      ...fields,
    });
  }
}

export interface RecipeRequestBody {
  mainIngredient?: string;
  desiredDish?: string;
  recipeDetails?: string;
  supermarket?: string;
  servings?: number;
  measurementUnit?: MeasurementUnit;
  availableTools?: string[];
  unavailableTools?: string[];
  avoidedTools?: string[];
  dietaryRestrictions?: string[];
  availableIngredients?: string[];
  prioritizeFridge?: boolean;
  mealType?: "breakfast" | "lunch" | "dinner" | "dessert";
  mode?: RecipeMode;
  language?: AppLanguage;
  aiProvider?: "auto" | "ai_gateway";
}

class RecipeResponseSchema {
  get(): JsonRecord {
    return {
      type: "OBJECT",
      required: [
        "id",
        "title",
        "summary",
        "assumptions",
        "kcal",
        "servings",
        "baseServings",
        "ingredients",
        "tools",
        "steps",
        "machineInstructions",
        "keyPoints",
        "nutritionAnalysis",
        "budget",
        "studentShopping",
        "beginnerGuide",
        "variations",
        "imageUrl",
      ],
      properties: {
        id: this.stringSchema(),
        title: this.stringSchema(),
        summary: {
          type: "OBJECT",
          required: ["whatItIs", "difficulty", "estimatedTimeMinutes"],
          properties: {
            whatItIs: this.stringSchema(),
            difficulty: this.stringSchema(),
            estimatedTimeMinutes: this.numberSchema(),
          },
        },
        assumptions: this.stringArraySchema(3),
        kcal: this.numberSchema(),
        servings: this.numberSchema(),
        baseServings: this.numberSchema(),
        ingredients: {
          type: "ARRAY",
          maxItems: 10,
          items: {
            type: "OBJECT",
            required: ["name", "quantity", "unit", "substitutions", "budgetSubstitutions", "baseQuantity"],
            properties: {
              name: this.stringSchema(),
              quantity: this.numberSchema(),
              unit: this.stringSchema(),
              substitutions: this.stringArraySchema(3),
              budgetSubstitutions: this.stringArraySchema(3),
              baseQuantity: this.numberSchema(),
            },
          },
        },
        tools: {
          type: "ARRAY",
          maxItems: 10,
          items: {
            type: "OBJECT",
            required: ["name", "alternative"],
            properties: {
              name: this.stringSchema(),
              alternative: this.stringSchema(),
            },
          },
        },
        steps: {
          type: "ARRAY",
          maxItems: 12,
          items: {
            type: "OBJECT",
            required: ["title", "instruction", "text", "timeMinutes", "visualCue", "timerSeconds", "stepIngredients", "beginnerTip", "commonMistake", "visualReference"],
            properties: {
              title: this.stringSchema(),
              instruction: this.stringSchema(),
              text: this.stringSchema(),
              timeMinutes: this.numberSchema(),
              visualCue: this.stringSchema(),
              timerSeconds: this.numberSchema(),
              stepIngredients: this.stringArraySchema(6),
              beginnerTip: this.stringSchema(),
              commonMistake: this.stringSchema(),
              visualReference: this.stringSchema(),
            },
          },
        },
        machineInstructions: {
          type: "ARRAY",
          maxItems: 12,
          items: {
            type: "OBJECT",
            required: ["type", "appliesToStep", "data"],
            properties: {
              type: this.stringSchema(),
              appliesToStep: this.numberSchema(),
              data: {
                type: "OBJECT",
                properties: {
                  titulo: this.stringSchema(),
                  tipoExtraccion: this.stringSchema(),
                  cafeGramos: this.stringSchema(),
                  molienda: this.stringSchema(),
                  aguaMl: this.stringSchema(),
                  ratio: this.stringSchema(),
                  tiempoExtraccionSegundos: this.stringSchema(),
                  temperaturaC: this.stringSchema(),
                  presionBar: this.stringSchema(),
                  resultadoEsperado: this.stringSchema(),
                  senalesCorrectas: this.stringSchema(),
                  alternativaCapsula: this.stringSchema(),
                  accion: this.stringSchema(),
                  tiempo: this.stringSchema(),
                  temperatura: this.stringSchema(),
                  velocidad: this.stringSchema(),
                  cubilete: this.stringSchema(),
                  espatula: this.stringSchema(),
                  estadoEsperado: this.stringSchema(),
                },
              },
            },
          },
        },
        keyPoints: {
          type: "OBJECT",
          required: ["criticalTechniques", "commonMistakes", "howToKnowItIsDone"],
          properties: {
            criticalTechniques: this.stringArraySchema(3),
            commonMistakes: this.stringArraySchema(3),
            howToKnowItIsDone: this.stringArraySchema(3),
          },
        },
        nutritionAnalysis: {
          type: "OBJECT",
          required: ["perServing", "total", "healthScore", "macroBalance", "highlights", "cautions", "stepInsights", "disclaimer"],
          properties: {
            perServing: this.nutritionValuesSchema(),
            total: this.nutritionValuesSchema(),
            healthScore: this.numberSchema(),
            macroBalance: this.stringSchema(),
            highlights: this.stringArraySchema(4),
            cautions: this.stringArraySchema(4),
            stepInsights: {
              type: "ARRAY",
              maxItems: 12,
              items: {
                type: "OBJECT",
                required: ["title", "instruction"],
                properties: {
                  title: this.stringSchema(),
                  instruction: this.stringSchema(),
                },
              },
            },
            disclaimer: this.stringSchema(),
          },
        },
        budget: {
          type: "OBJECT",
          required: ["estimatedTotalEuros", "estimatedPerServingEuros", "confidence", "savingTips"],
          properties: {
            estimatedTotalEuros: this.numberSchema(),
            estimatedPerServingEuros: this.numberSchema(),
            confidence: this.stringSchema(),
            savingTips: this.stringArraySchema(4),
          },
        },
        studentShopping: {
          type: "OBJECT",
          required: ["buyOnlyIfMissing", "pantryBasics", "cheapSwaps"],
          properties: {
            buyOnlyIfMissing: this.stringArraySchema(8),
            pantryBasics: this.stringArraySchema(8),
            cheapSwaps: this.stringArraySchema(4),
          },
        },
        beginnerGuide: {
          type: "OBJECT",
          required: ["level", "techniques", "safetyWarnings", "weeklyCheapMenuIdeas"],
          properties: {
            level: this.stringSchema(),
            techniques: this.stringArraySchema(5),
            safetyWarnings: this.stringArraySchema(5),
            weeklyCheapMenuIdeas: this.stringArraySchema(5),
          },
        },
        variations: this.stringArraySchema(3),
        imageUrl: this.stringSchema(),
      },
    };
  }

  private stringSchema(): JsonRecord {
    return { type: "STRING" };
  }

  private numberSchema(): JsonRecord {
    return { type: "NUMBER" };
  }

  private nutritionValuesSchema(): JsonRecord {
    return {
      type: "OBJECT",
      required: ["kcal", "proteinGrams", "carbsGrams", "fatGrams", "fiberGrams", "sugarGrams", "sodiumMilligrams"],
      properties: {
        kcal: this.numberSchema(),
        proteinGrams: this.numberSchema(),
        carbsGrams: this.numberSchema(),
        fatGrams: this.numberSchema(),
        fiberGrams: this.numberSchema(),
        sugarGrams: this.numberSchema(),
        sodiumMilligrams: this.numberSchema(),
      },
    };
  }

  private stringArraySchema(maxItems: number): JsonRecord {
    return {
      type: "ARRAY",
      maxItems,
      items: this.stringSchema(),
    };
  }
}

class RecipeRequestReader {
  read(req: any): RecipeRequestBody {
    if (!req.body) return {};
    if (typeof req.body === "string") {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    return req.body;
  }
}

class StepTimingNormalizer {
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

  normalizeRecipe(candidate: unknown): unknown {
    if (!this.isRecord(candidate)) return candidate;
    const steps = candidate.steps;
    if (!Array.isArray(steps)) return candidate;

    for (const step of steps) {
      if (this.isRecord(step)) this.normalizeStep(step);
    }

    return candidate;
  }

  private normalizeStep(step: Record<string, unknown>): void {
    const text = typeof step.text === "string" ? step.text : "";
    const currentTimer = this.readNonNegativeNumber(step.timerSeconds);
    const currentMinutes = this.readNonNegativeNumber(step.timeMinutes);
    const inferredSeconds = this.inferSeconds(text, currentMinutes);
    const timerSeconds = Math.max(currentTimer, inferredSeconds);

    step.timerSeconds = timerSeconds;
    if (currentMinutes <= 0 && timerSeconds > 0) {
      step.timeMinutes = Math.max(1, Math.round(timerSeconds / 60));
    }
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

  private isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }
}

class RecipeJsonCanonicalizer {
  private readonly timingNormalizer = new StepTimingNormalizer();
  private readonly contentValidator = new RecipeContentValidator();
  private readonly thermomixValidator = new ThermomixRecipeValidator();

  normalize(candidate: unknown, req: RecipeRequestBody): JsonRecord {
    const source = this.unwrapRecipe(candidate);
    const requestedServings = this.positiveInteger(req.servings, 2);
    const servings = this.positiveInteger(source.servings, requestedServings);

    const recipe: JsonRecord = {
      id: this.nonEmptyString(source.id, this.uuid()),
      title: this.nonEmptyString(source.title, "Receta generada"),
      summary: this.summary(source.summary),
      assumptions: this.stringArray(source.assumptions, 3),
      kcal: this.nonNegativeNumber(source.kcal, 0),
      servings,
      baseServings: this.positiveInteger(source.baseServings, servings),
      ingredients: this.ingredients(source.ingredients),
      tools: this.tools(source.tools),
      steps: this.steps(source.steps),
      machineInstructions: this.machineInstructions(candidate, source),
      keyPoints: this.keyPoints(source.keyPoints),
      nutritionAnalysis: this.nutritionAnalysis(source.nutritionAnalysis, source.kcal, servings),
      budget: this.budget(source.budget),
      studentShopping: this.studentShopping(source.studentShopping),
      beginnerGuide: this.beginnerGuide(source.beginnerGuide),
      variations: this.stringArray(source.variations, 3),
      imageUrl: this.stringValue(source.imageUrl),
    };

    this.ensureRequestedPrimaryTool(recipe, req);
    const normalized = this.timingNormalizer.normalizeRecipe(recipe) as JsonRecord;
    this.contentValidator.assertUseful(normalized);
    this.thermomixValidator.assertAligned(normalized, req);
    return normalized;
  }

  private unwrapRecipe(candidate: unknown): JsonRecord {
    if (!this.isRecord(candidate)) return {};
    if (this.isRecord(candidate.recipe)) return candidate.recipe;
    if (this.isRecord(candidate.data)) return candidate.data;
    if (this.isRecord(candidate.result)) return candidate.result;
    return candidate;
  }

  private summary(value: unknown): JsonRecord {
    const source = this.isRecord(value) ? value : {};
    return {
      whatItIs: this.stringValue(source.whatItIs),
      difficulty: this.nonEmptyString(source.difficulty, "Media"),
      estimatedTimeMinutes: this.nonNegativeNumber(source.estimatedTimeMinutes, 0),
    };
  }

  private ingredients(value: unknown): JsonRecord[] {
    const items: JsonRecord[] = [];
    if (!Array.isArray(value)) return items;

    for (const item of value) {
      if (!this.isRecord(item)) continue;
      const quantity = this.nonNegativeNumber(item.quantity, 0);
      const ingredient: JsonRecord = {
        name: this.nonEmptyString(item.name, "Ingrediente"),
        quantity,
        unit: this.stringValue(item.unit),
        substitutions: this.stringArray(item.substitutions, 3),
        budgetSubstitutions: this.stringArray(item.budgetSubstitutions, 3),
        baseQuantity: this.nonNegativeNumber(item.baseQuantity, quantity),
      };
      items.push(ingredient);
      if (items.length >= 10) break;
    }

    return items;
  }

  private tools(value: unknown): JsonRecord[] {
    const items: JsonRecord[] = [];
    if (!Array.isArray(value)) return items;

    for (const item of value) {
      if (!this.isRecord(item)) continue;
      const tool: JsonRecord = {
        name: this.nonEmptyString(item.name, "Utensilio"),
        alternative: this.stringValue(item.alternative),
      };
      items.push(tool);
      if (items.length >= 10) break;
    }

    const normalizedNames = normalizeKitchenToolList(items.map((item) => this.stringValue(item.name)));
    return normalizedNames.map((name) => {
      const original = items.find((item) => this.stringValue(item.name) === name);
      return {
        name,
        alternative: original ? this.stringValue(original.alternative) : "",
      };
    });
  }

  private steps(value: unknown): JsonRecord[] {
    const items: JsonRecord[] = [];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (!this.isRecord(item)) continue;
        const instruction = this.nonEmptyString(item.instruction, this.nonEmptyString(item.text, "Continua con la preparacion siguiendo las cantidades indicadas."));
        const step: JsonRecord = {
          title: this.nonEmptyString(item.title, `Paso ${items.length + 1}`),
          instruction,
          text: this.nonEmptyString(item.text, instruction),
          timeMinutes: this.nonNegativeNumber(item.timeMinutes, 0),
          visualCue: this.stringValue(item.visualCue),
          timerSeconds: this.nonNegativeNumber(item.timerSeconds, 0),
          stepIngredients: this.stringArray(item.stepIngredients, 6),
          beginnerTip: this.stringValue(item.beginnerTip),
          commonMistake: this.stringValue(item.commonMistake),
          visualReference: this.stringValue(item.visualReference),
        };
        items.push(step);
        if (items.length >= 12) break;
      }
    }

    if (items.length === 0) {
      items.push({
        title: "Preparacion",
        instruction: "Prepara la receta siguiendo las cantidades indicadas.",
        text: "Prepara la receta siguiendo las cantidades indicadas.",
        timeMinutes: 0,
        visualCue: "",
        timerSeconds: 0,
        stepIngredients: [],
      });
    }

    return items;
  }

  private machineInstructions(candidate: unknown, source: JsonRecord): JsonRecord[] {
    const envelope = this.isRecord(candidate) ? candidate : {};
    const data = this.isRecord(envelope.data) ? envelope.data : {};
    const raw = source.machineInstructions
      ?? source.machine_instructions
      ?? envelope.machineInstructions
      ?? envelope.machine_instructions
      ?? data.machineInstructions
      ?? data.machine_instructions
      ?? [];
    return normalizeMachineInstructions(raw) as unknown as JsonRecord[];
  }

  private ensureRequestedPrimaryTool(recipe: JsonRecord, req: RecipeRequestBody): void {
    const generationMode = buildRecipeGenerationMode(Array.isArray(req.availableTools) ? req.availableTools : []);
    if (generationMode.recipe_mode !== "thermomix_first") return;

    const tools = Array.isArray(recipe.tools) ? recipe.tools : [];
    const toolNames = tools
      .map((tool) => this.isRecord(tool) ? this.stringValue(tool.name) : "")
      .filter(Boolean);
    if (hasThermomixTool(toolNames)) return;

    recipe.tools = [{ name: "Thermomix", alternative: "" }, ...tools];
  }

  private keyPoints(value: unknown): JsonRecord {
    const source = this.isRecord(value) ? value : {};
    return {
      criticalTechniques: this.stringArray(source.criticalTechniques, 3),
      commonMistakes: this.stringArray(source.commonMistakes, 3),
      howToKnowItIsDone: this.stringArray(source.howToKnowItIsDone, 3),
    };
  }

  private nutritionAnalysis(value: unknown, kcal: unknown, servings: number): JsonRecord {
    const source = this.isRecord(value) ? value : {};
    const perServing = this.nutritionValues(source.perServing, this.nonNegativeNumber(kcal, 0));
    return {
      perServing,
      total: this.nutritionValues(source.total, this.nonNegativeNumber(perServing.kcal, 0) * servings),
      healthScore: Math.min(100, this.nonNegativeNumber(source.healthScore, 0)),
      macroBalance: this.stringValue(source.macroBalance),
      highlights: this.stringArray(source.highlights, 4),
      cautions: this.stringArray(source.cautions, 4),
      stepInsights: this.nutritionStepInsights(source.stepInsights),
      disclaimer: this.nonEmptyString(
        source.disclaimer,
        "Valores estimados por IA; pueden variar segun marcas, cantidades exactas y metodos de coccion.",
      ),
    };
  }

  private budget(value: unknown): JsonRecord {
    const source = this.isRecord(value) ? value : {};
    return {
      estimatedTotalEuros: this.nonNegativeNumber(source.estimatedTotalEuros, 0),
      estimatedPerServingEuros: this.nonNegativeNumber(source.estimatedPerServingEuros, 0),
      confidence: this.nonEmptyString(source.confidence, "Estimacion orientativa"),
      savingTips: this.stringArray(source.savingTips, 4),
    };
  }

  private studentShopping(value: unknown): JsonRecord {
    const source = this.isRecord(value) ? value : {};
    return {
      buyOnlyIfMissing: this.stringArray(source.buyOnlyIfMissing, 8),
      pantryBasics: this.stringArray(source.pantryBasics, 8),
      cheapSwaps: this.stringArray(source.cheapSwaps, 4),
    };
  }

  private beginnerGuide(value: unknown): JsonRecord {
    const source = this.isRecord(value) ? value : {};
    return {
      level: this.nonEmptyString(source.level, "Nivel cero"),
      techniques: this.stringArray(source.techniques, 5),
      safetyWarnings: this.stringArray(source.safetyWarnings, 5),
      weeklyCheapMenuIdeas: [],
    };
  }

  private nutritionValues(value: unknown, fallbackKcal: number): JsonRecord {
    const source = this.isRecord(value) ? value : {};
    return {
      kcal: this.nonNegativeNumber(source.kcal, fallbackKcal),
      proteinGrams: this.nonNegativeNumber(source.proteinGrams, 0),
      carbsGrams: this.nonNegativeNumber(source.carbsGrams, 0),
      fatGrams: this.nonNegativeNumber(source.fatGrams, 0),
      fiberGrams: this.nonNegativeNumber(source.fiberGrams, 0),
      sugarGrams: this.nonNegativeNumber(source.sugarGrams, 0),
      sodiumMilligrams: this.nonNegativeNumber(source.sodiumMilligrams, 0),
    };
  }

  private nutritionStepInsights(value: unknown): JsonRecord[] {
    const items: JsonRecord[] = [];
    if (!Array.isArray(value)) return items;

    for (const item of value) {
      if (!this.isRecord(item)) continue;
      items.push({
        title: this.nonEmptyString(item.title, `Paso ${items.length + 1}`),
        instruction: this.nonEmptyString(item.instruction, "Impacto nutricional estimado de este paso."),
      });
      if (items.length >= 12) break;
    }

    return items;
  }

  private stringArray(value: unknown, maxItems: number): string[] {
    const items: string[] = [];
    if (!Array.isArray(value)) return items;

    for (const item of value) {
      const text = this.stringValue(item).trim();
      if (!text) continue;
      items.push(text);
      if (items.length >= maxItems) break;
    }

    return items;
  }

  private nonEmptyString(value: unknown, fallback: string): string {
    const text = this.stringValue(value).trim();
    return text || fallback;
  }

  private stringValue(value: unknown): string {
    if (typeof value === "string") return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    return "";
  }

  private nonNegativeNumber(value: unknown, fallback: number): number {
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue) || numberValue < 0) return fallback;
    return numberValue;
  }

  private positiveInteger(value: unknown, fallback: number): number {
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue) || numberValue <= 0) return Math.max(1, Math.round(fallback));
    return Math.max(1, Math.round(numberValue));
  }

  private uuid(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "00000000-0000-4000-8000-000000000000";
  }

  private isRecord(value: unknown): value is JsonRecord {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }
}

class RecipeContentValidator {
  assertUseful(recipe: JsonRecord): void {
    const problems: string[] = [];

    if (!this.hasRealIngredients(recipe.ingredients)) {
      problems.push("ingredientes reales");
    }

    if (!this.hasRealSteps(recipe.steps)) {
      problems.push("pasos de preparacion reales");
    }

    if (problems.length > 0) {
      throw new Error(`La IA devolvio una receta incompleta: faltan ${problems.join(" y ")}.`);
    }
  }

  private hasRealIngredients(value: unknown): boolean {
    if (!Array.isArray(value)) return false;
    for (const item of value) {
      if (!this.isRecord(item)) continue;
      const name = this.cleanText(item.name);
      if (name && name !== "ingrediente") return true;
    }
    return false;
  }

  private hasRealSteps(value: unknown): boolean {
    if (!Array.isArray(value)) return false;
    for (const item of value) {
      if (!this.isRecord(item)) continue;
      const text = this.cleanText(item.text || item.instruction);
      if (text && text !== "prepara la receta siguiendo las cantidades indicadas." && text.length >= 20) {
        return true;
      }
    }
    return false;
  }

  private cleanText(value: unknown): string {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  }

  private isRecord(value: unknown): value is JsonRecord {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }
}

class ThermomixRecipeValidator {
  private readonly compatibleKeywords = [
    "mezcla", "mezclar", "tritura", "triturar", "bate", "batir", "amasa", "amasar",
    "emulsiona", "emulsionar", "calienta", "calentar", "sofrie", "sofreir", "sofrÃ­e", "sofreÃ­r",
    "cocina", "cocinar", "cuece", "cocer", "vapor", "varoma", "trocea", "trocear",
    "pica", "picar", "remueve", "remover", "pesa", "pesar",
  ];

  assertAligned(recipe: JsonRecord, req: RecipeRequestBody): void {
    const generationMode = buildRecipeGenerationMode(Array.isArray(req.availableTools) ? req.availableTools : []);
    if (generationMode.recipe_mode !== "thermomix_first") return;

    const problems: string[] = [];
    const instructions = this.thermomixInstructions(recipe.machineInstructions);
    if (instructions.length === 0) {
      problems.push("falta machineInstructions type=thermomix");
    }

    if (instructions.length > 0 && !instructions.some((instruction) => this.hasCoreSettings(instruction))) {
      problems.push("faltan tiempo, temperatura y velocidad en Thermomix");
    }

    const steps = this.steps(recipe.steps);
    const coveredSteps = this.coveredThermomixSteps(steps, instructions);
    if (coveredSteps.size === 0) {
      problems.push("ningun paso queda vinculado a Thermomix");
    }

    const compatibleStepIndexes = steps
      .map((step, index) => this.isCompatibleStep(step) ? index : -1)
      .filter((index) => index >= 0);
    if (compatibleStepIndexes.length >= 2) {
      const coveredCompatible = compatibleStepIndexes.filter((index) => coveredSteps.has(index)).length;
      const requiredCoverage = Math.ceil(compatibleStepIndexes.length / 2);
      if (coveredCompatible < requiredCoverage) {
        problems.push("la mayoria de pasos compatibles no usan Thermomix");
      }
    }

    if (problems.length > 0) {
      throw new Error(`La IA devolvio una receta incompleta para Thermomix: ${problems.join("; ")}.`);
    }
  }

  private thermomixInstructions(value: unknown): JsonRecord[] {
    if (!Array.isArray(value)) return [];
    return value.filter((instruction): instruction is JsonRecord => {
      if (!this.isRecord(instruction)) return false;
      return this.normalizeText(this.stringValue(instruction.type)).includes("thermomix");
    });
  }

  private hasCoreSettings(instruction: JsonRecord): boolean {
    const data = this.isRecord(instruction.data) ? instruction.data : {};
    return !!this.stringValue(data.tiempo)
      && !!this.stringValue(data.temperatura)
      && !!this.stringValue(data.velocidad);
  }

  private coveredThermomixSteps(steps: JsonRecord[], instructions: JsonRecord[]): Set<number> {
    const covered = new Set<number>();
    for (let index = 0; index < steps.length; index += 1) {
      if (this.stepMentionsThermomix(steps[index])) covered.add(index);
    }

    for (const instruction of instructions) {
      const appliesToStep = Number(instruction.appliesToStep ?? instruction.applies_to_step);
      if (!Number.isFinite(appliesToStep)) continue;
      const normalizedStep = Math.round(appliesToStep);
      covered.add(normalizedStep <= 0 ? 0 : normalizedStep - 1);
    }

    return covered;
  }

  private steps(value: unknown): JsonRecord[] {
    if (!Array.isArray(value)) return [];
    return value.filter((step): step is JsonRecord => this.isRecord(step));
  }

  private isCompatibleStep(step: JsonRecord): boolean {
    const text = this.stepText(step);
    return this.compatibleKeywords.some((keyword) => text.includes(this.normalizeText(keyword)));
  }

  private stepMentionsThermomix(step: JsonRecord): boolean {
    const text = this.stepText(step);
    return text.includes("thermomix")
      || text.includes("velocidad")
      || text.includes("varoma")
      || text.includes("giro inverso")
      || text.includes("sentido inverso")
      || text.includes("mariposa");
  }

  private stepText(step: JsonRecord): string {
    return this.normalizeText([
      step.title,
      step.instruction,
      step.text,
      step.visualCue,
    ].map((value) => this.stringValue(value)).join(" "));
  }

  private normalizeText(value: string): string {
    return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  private stringValue(value: unknown): string {
    if (typeof value === "string") return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    return "";
  }

  private isRecord(value: unknown): value is JsonRecord {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }
}

export class RecipePromptBuilder {
  private readonly systemPrompt = "Genera recetas reales, claras y cocinables. Devuelve solo JSON valido sin Markdown. Prioriza latencia baja: receta compacta, util y completa, sin explicaciones fuera del JSON. Respeta raciones, utensilios disponibles, restricciones y presupuesto estudiante. Cada paso debe ser accionable para alguien principiante: verbo inicial, utensilio/ingrediente, tiempo si aplica y senal de exito. No des consejos medicos ni prometas precision clinica.";

  private readonly schemaHint = `Devuelve un unico objeto JSON con esta forma compacta:
{
  "title": "",
  "summary": { "whatItIs": "", "difficulty": "Facil", "estimatedTimeMinutes": 0 },
  "assumptions": [],
  "kcal": 0,
  "servings": 0,
  "ingredients": [ { "name": "", "quantity": 0, "unit": "", "substitutions": [], "budgetSubstitutions": [], "baseQuantity": 0 } ],
  "tools": [ { "name": "", "alternative": "" } ],
  "steps": [ { "title": "", "instruction": "", "text": "", "timeMinutes": 0, "timerSeconds": 0, "visualCue": "", "stepIngredients": [], "beginnerTip": "", "commonMistake": "", "visualReference": "" } ],
  "machineInstructions": [ { "type": "thermomix", "appliesToStep": 1, "data": { "titulo": "", "accion": "", "tiempo": "", "temperatura": "", "velocidad": "", "giroInverso": false, "mariposa": false, "varoma": false, "cubilete": "puesto|quitado|no_aplica", "espatula": "", "estadoEsperado": "" } } ],
  "keyPoints": { "criticalTechniques": [], "commonMistakes": [], "howToKnowItIsDone": [] },
  "nutritionAnalysis": { "perServing": { "kcal": 0, "proteinGrams": 0, "carbsGrams": 0, "fatGrams": 0, "fiberGrams": 0, "sugarGrams": 0, "sodiumMilligrams": 0 }, "total": { "kcal": 0, "proteinGrams": 0, "carbsGrams": 0, "fatGrams": 0, "fiberGrams": 0, "sugarGrams": 0, "sodiumMilligrams": 0 }, "healthScore": 0, "macroBalance": "", "highlights": [], "cautions": [], "stepInsights": [], "disclaimer": "" },
  "budget": { "estimatedTotalEuros": 0, "estimatedPerServingEuros": 0, "confidence": "", "savingTips": [] },
  "studentShopping": { "buyOnlyIfMissing": [], "pantryBasics": [], "cheapSwaps": [] },
  "beginnerGuide": { "level": "Nivel cero", "techniques": [], "safetyWarnings": [], "weeklyCheapMenuIdeas": [] },
  "variations": [],
  "imageUrl": ""
}
Limites: 5-8 ingredientes, 5-7 pasos, 0-3 elementos por lista. text debe repetir instruction. imageUrl siempre "". weeklyCheapMenuIdeas siempre []. machineInstructions solo si hay Thermomix o cafetera.`;

  getSystemPrompt(): string {
    return this.systemPrompt;
  }

  buildUserPrompt(req: RecipeRequestBody): string {
    const mode = req.mode === "fridge" ? "fridge" : "classic";
    const generationMode = buildRecipeGenerationMode(Array.isArray(req.availableTools) ? req.availableTools : []);
    const prioritizeFridge = mode === "fridge" || req.prioritizeFridge !== false;
    const mealType = this.mealType(req.mealType);
    const fridgeLine = prioritizeFridge
      ? `Inventario guardado del usuario: ${this.joinValues(req.availableIngredients) || "(vacío)"}.`
      : "Inventario guardado: el usuario ha desactivado su uso para esta receta.";

    return `Idioma obligatorio de toda la receta=${getLanguagePromptName(normalizeAppLanguage(req.language))}
Ingrediente=${this.text(req.mainIngredient) || "(libre)"}
Plato=${this.text(req.desiredDish) || "(libre)"}
Detalles culinarios del usuario=${this.text(req.recipeDetails) || "(ninguno)"}
Supermercado preferido=${this.text(req.supermarket) || "(cualquier supermercado)"}
Raciones=${this.servings(req.servings)}
Unidad de medida obligatoria=${getMeasurementUnitPrompt(req.measurementUnit)}
Utensilios disponibles y preferidos=${this.joinValues(req.availableTools) || "(ninguno marcado como preferido)"}
Utensilios que NO tiene el usuario y NO debes usar=${this.joinValues(req.unavailableTools) || "(ninguno)"}
Utensilios permitidos solo si son necesarios, pero evita priorizarlos=${this.joinValues(req.avoidedTools) || "(ninguno)"}
Modo de generacion=${generationMode.recipe_mode}
Herramienta principal=${generationMode.primary_tool || "(ninguna)"}
Restricciones=${this.joinValues(req.dietaryRestrictions) || "(ninguna)"}
Tipo de comida solicitado=${mealType}
${fridgeLine}

Regla de supermercado: prioriza ingredientes que suelen encontrarse en el supermercado indicado, sin afirmar stock, precio, marca, producto exclusivo ni disponibilidad real. Si no puedes garantizar un ingrediente, ofrece una alternativa genérica claramente indicada.
Regla de utensilios: no incluyas en tools ni pasos utensilios no disponibles. Si una tecnica requiere uno, adapta la receta o da una alternativa simple con utensilios disponibles/preferidos. Los utensilios de evitar solo pueden aparecer si no hay alternativa simple.
Regla de inventario: si el inventario está activo, construye la receta usando primero y en la mayor medida posible esos ingredientes. Solo añade ingredientes externos cuando omitirlos o sustituirlos perjudique de forma clara el resultado. Incluye exclusivamente esas compras imprescindibles en studentShopping.buyOnlyIfMissing; no afirmes que el inventario cubre cantidades que no aparecen en la lista.
Regla de tipo de comida: cuando se indique, la receta completa debe encajar claramente como ${mealType}; no cambies a otra categoría aunque algunos ingredientes sean más habituales en ella.
Regla de medidas: expresa todos los ingredientes medibles en la unidad elegida y no mezcles con otro sistema. Los alimentos contables, como huevos o piezas de fruta, pueden mantenerse en unidades. Redondea a cantidades culinarias prácticas sin cambiar la proporción de la receta.

${this.generationModeRules(generationMode)}

${this.specialToolRules(req)}

${this.schemaHint}`;
  }

  private text(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
  }

  private mealType(value: RecipeRequestBody["mealType"]): string {
    if (value === "breakfast") return "desayuno";
    if (value === "lunch") return "almuerzo";
    if (value === "dinner") return "cena";
    if (value === "dessert") return "postre";
    return "(libre)";
  }

  private servings(value: unknown): number {
    const n = Number(value ?? 2);
    if (!Number.isFinite(n)) return 2;
    return Math.min(20, Math.max(1, Math.round(n)));
  }

  private joinValues(value: unknown): string {
    if (!Array.isArray(value)) return "";
    const items: string[] = [];
    for (const item of value) {
      if (typeof item === "string" && item.trim()) items.push(item.trim());
    }
    return items.join(", ");
  }

  private specialToolRules(req: RecipeRequestBody): string {
    const tools = (Array.isArray(req.availableTools) ? req.availableTools : [])
      .filter((tool): tool is string => typeof tool === "string")
      .map((tool) => tool.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

    const hasThermomix = tools.some((tool) => tool.includes("thermomix") || tool.includes("robot") || tool.includes("procesador"));
    const hasEspresso = tools.some((tool) => tool.includes("espresso") || tool.includes("cafetera universal"));
    const hasCapsule = tools.some((tool) => tool.includes("dolce gusto") || tool.includes("capsula") || tool.includes("cafetera universal"));
    const lines: string[] = [];

    if (hasThermomix) {
      lines.push("Thermomix: priorizala para mezclar, triturar, cocinar, sofreir, vapor o amasar cuando encaje. En pasos Thermomix agrega machineInstructions type=\"thermomix\" con accion, tiempo, temperatura, velocidad, giroInverso, mariposa, varoma, cubilete, espatula y estadoEsperado.");
    }

    if (hasEspresso || hasCapsule) {
      lines.push("Cafe: si hay extraccion, usa machineInstructions type=\"cafetera_universal\" con tipoExtraccion, cafeGramos, molienda, aguaMl, ratio, tiempoExtraccionSegundos, temperaturaC, presionBar, resultadoEsperado, senalesCorrectas y alternativaCapsula. El texto principal solo debe decir que se prepare el cafe.");
    }

    return lines.join("\n");
  }

  private generationModeRules(generationMode: RecipeGenerationMode): string {
    if (generationMode.recipe_mode !== "thermomix_first") return "";
    return `REGLA CRITICA DE THERMOMIX:
Si los utensilios normalizados contienen "thermomix", debes generar una receta para Thermomix, no una receta generica.

Prioriza Thermomix para mezclar, triturar, batir, amasar, emulsionar, calentar, sofreir, cocinar y vapor.

Cada paso realizado con Thermomix debe incluir obligatoriamente dentro de machineInstructions:
- type: "thermomix"
- appliesToStep con el numero de paso
- data.tiempo
- data.temperatura
- data.velocidad
- data.giroInverso
- data.mariposa
- data.varoma
- data.cubilete
- data.estadoEsperado

Solo puedes usar otros utensilios si Thermomix no es adecuada, si hay una razon de seguridad o si el utensilio alternativo es imprescindible. En ese caso, justifica brevemente el motivo en el texto del paso.

Devuelve las instrucciones Thermomix en formato estructurado dentro de machineInstructions, no como texto libre mezclado sin estructura.`;
  }
}

class SupabaseRecipeGuard {
  getAnonKey(): string {
    return getSupabasePublicKey();
  }

  getAuthHeader(req: any): string {
    const header = req.headers.authorization || req.headers.Authorization || "";
    return typeof header === "string" ? header : "";
  }

  async getUser(authHeader: string): Promise<{ id: string; email: string | null }> {
    if (!authHeader) throw new Error("Unauthorized");

    const client = createClient(
      getSupabaseUrl(),
      this.getAnonKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) throw new Error("Unauthorized");

    return { id: data.user.id, email: data.user.email ?? null };
  }

  async assertCanGenerate(userId: string, mode: RecipeMode): Promise<{ isPremium: boolean; today: string }> {
    const admin = this.createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("plan, is_creator, subscription_status, premium_expires_at")
      .eq("id", userId)
      .maybeSingle();

    const isPremium = hasPremiumEntitlement(profile);
    const today = new Date().toISOString().slice(0, 10);
    if (isPremium) return { isPremium, today };

    const { data: usageRow } = await admin
      .from("usage_limits")
      .select("recipes_generated_today, fridge_feature_used")
      .eq("user_id", userId)
      .eq("date", today)
      .maybeSingle();

    if ((usageRow?.recipes_generated_today ?? 0) >= 4) {
      throw new Error("Has alcanzado el limite diario gratuito: puedes generar o importar hasta 4 recetas al dia. Hazte Premium para recetas ilimitadas.");
    }

    if (mode === "fridge") {
      const { data: everUsed } = await admin
        .from("usage_limits")
        .select("id")
        .eq("user_id", userId)
        .eq("fridge_feature_used", true)
        .limit(1);
      if ((everUsed?.length ?? 0) > 0) throw new Error("El modo nevera completo es Premium.");
    }

    return { isPremium, today };
  }

  async incrementUsage(userId: string, today: string, mode: RecipeMode): Promise<void> {
    const admin = this.createAdminClient();
    const { data: usageRow } = await admin
      .from("usage_limits")
      .select("recipes_generated_today, fridge_feature_used")
      .eq("user_id", userId)
      .eq("date", today)
      .maybeSingle();

    const next = (usageRow?.recipes_generated_today ?? 0) + 1;
    const fridgeUsed = (usageRow?.fridge_feature_used ?? false) || mode === "fridge";
    await admin
      .from("usage_limits")
      .upsert(
        { user_id: userId, date: today, recipes_generated_today: next, fridge_feature_used: fridgeUsed },
        { onConflict: "user_id,date" },
      );
  }

  private createAdminClient() {
    return createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
  }
}

class GeminiRecipeProvider {
  private readonly canonicalizer = new RecipeJsonCanonicalizer();
  private readonly timeoutConfig = new RecipeGenerationTimeoutConfig();
  private readonly maxAttempts = 2;
  private readonly retryDelaysMs = [650, 0];

  constructor(private readonly promptBuilder: RecipePromptBuilder) {}

  async generate(req: RecipeRequestBody, budget: RecipeGenerationBudget): Promise<RecipeProviderResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) throw new Error("Falta GEMINI_API_KEY en Vercel.");

    const errors: string[] = [];
    for (const model of this.getModels()) {
      if (!budget.canStart(4000)) break;
      try {
        return await this.generateWithModel(req, apiKey, model, budget);
      } catch (error) {
        errors.push(`${model}: ${error instanceof Error ? error.message : String(error)}`);
        if (!this.shouldTryNextModel(error)) throw error;
      }
    }

    throw new Error(`Gemini no pudo generar con ningun modelo configurado. ${this.describeModelErrors(errors)}`);
  }

  private getApiKey(): string {
    return process.env.GEMINI_API_KEY
      || process.env.GOOGLE_API_KEY
      || process.env.GOOGLE_GENERATIVE_AI_API_KEY
      || "";
  }

  private getModels(): string[] {
    const configured = typeof process.env.GEMINI_RECIPE_MODEL === "string"
      ? process.env.GEMINI_RECIPE_MODEL.trim()
      : "";
    const supportedConfigured = /^(gemini-1\.5|gemini-2\.0)/.test(configured) ? "" : configured;
    return this.uniqueModels([
      supportedConfigured,
      "gemini-2.5-flash-lite",
      "gemini-2.5-flash",
    ]);
  }

  private uniqueModels(models: string[]): string[] {
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const model of models) {
      const normalized = model.trim();
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      unique.push(normalized);
    }
    return unique;
  }

  private async generateWithModel(req: RecipeRequestBody, apiKey: string, model: string, budget: RecipeGenerationBudget): Promise<RecipeProviderResult> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      let response: Response;
      try {
        const timeoutMs = budget.timeoutMs("intentar Gemini", this.timeoutConfig.geminiMs(), 4000);
        response = await this.requestProvider(url, this.buildPayload(req, attempt > 1), timeoutMs, model);
      } catch (error) {
        if (this.isTimeoutError(error) || attempt === this.maxAttempts) throw error;
        console.error("Gemini provider request failed", {
          model,
          attempt,
          attempts: this.maxAttempts,
          error: error instanceof Error ? error.message : error,
        });
        await this.sleep(this.delayForAttempt(attempt));
        continue;
      }

      if (response.ok) {
        const data = await response.json();
        const content = this.extractContent(data);
        try {
          return {
            recipe: this.canonicalizer.normalize(this.parseRecipeJson(content), req),
            provider: "gemini",
            model,
          };
        } catch (error) {
          if (!this.isModelJsonError(error) || attempt === this.maxAttempts) throw error;
          console.error("Bad JSON from Gemini, retrying with stricter prompt", {
            model,
            attempt,
            attempts: this.maxAttempts,
            error: error instanceof Error ? error.message : error,
            preview: content.slice(0, 1200),
          });
          await this.sleep(this.delayForAttempt(attempt));
          continue;
        }
      }

      const details = await response.text().catch(() => "");
      console.error("Gemini provider error", {
        model,
        status: response.status,
        attempt,
        attempts: this.maxAttempts,
        details: details.slice(0, 1000),
      });

      if (!this.isRetryableStatus(response.status) || attempt === this.maxAttempts) {
        throw this.providerError(response.status);
      }

      await this.sleep(this.delayForAttempt(attempt));
    }

    throw this.providerError(503);
  }

  private buildPayload(req: RecipeRequestBody, strictJson: boolean): unknown {
    const strictInstruction = strictJson
      ? "\n\nREINTENTO OBLIGATORIO: devuelve un unico objeto JSON completo, parseable con JSON.parse, sin Markdown, sin comentarios, sin texto fuera del JSON, sin comas finales y con todas las llaves y arrays cerrados. No expliques nada."
      : "";

    return {
      systemInstruction: { parts: [{ text: this.promptBuilder.getSystemPrompt() }] },
      contents: [{ role: "user", parts: [{ text: `${this.promptBuilder.buildUserPrompt(req)}${strictInstruction}` }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: strictJson ? 0.15 : 0.35,
        maxOutputTokens: this.timeoutConfig.maxOutputTokens(),
      },
    };
  }

  private async requestProvider(url: string, payload: unknown, timeoutMs: number, model: string): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      return await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });
    } catch (error) {
      if (this.isAbortError(error)) {
        throw new Error(`Gemini (${model}) esta tardando demasiado. Espera unos segundos e intentalo de nuevo.`);
      }
      throw new Error(`No se pudo contactar con Gemini (${model}). Intentalo de nuevo.`);
    } finally {
      clearTimeout(timeout);
    }
  }

  private isRetryableStatus(status: number): boolean {
    return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
  }

  private providerError(status: number): Error {
    if (status === 429) {
      return new Error(`Gemini provider status ${status}: demasiadas solicitudes.`);
    }
    if (status === 400) {
      return new Error("Gemini provider status 400: solicitud rechazada por payload, modelo o formato de respuesta.");
    }
    if (status === 401 || status === 403) {
      return new Error(`Gemini provider status ${status}: API key no autorizada.`);
    }
    if (status === 404) {
      return new Error("Gemini provider status 404: modelo no encontrado o no disponible.");
    }
    if (this.isRetryableStatus(status)) {
      return new Error(`Gemini provider status ${status}: servicio saturado temporalmente.`);
    }
    return new Error(`Gemini provider status ${status}: error del proveedor de IA.`);
  }

  private delayForAttempt(attempt: number): number {
    return this.retryDelaysMs[attempt - 1] ?? 0;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  private isTimeoutError(error: unknown): boolean {
    return error instanceof Error && error.message.toLowerCase().includes("tardando demasiado");
  }

  private shouldTryNextModel(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (message.includes("api key") || message.includes("api_key") || message.includes("no autorizada")) return false;
    return message.includes("tardando demasiado")
      || message.includes("timeout")
      || message.includes("provider status")
      || message.includes("modelo no encontrado")
      || message.includes("model not found")
      || message.includes("payload")
      || message.includes("formato de respuesta")
      || message.includes("json invalido")
      || message.includes("receta incompleta")
      || message.includes("no se pudo contactar");
  }

  private describeModelErrors(errors: string[]): string {
    return errors
      .map((error) => error.slice(0, 180))
      .join(" | ")
      .slice(0, 420);
  }

  private isModelJsonError(error: unknown): boolean {
    return error instanceof Error && error.message.toLowerCase().includes("json invalido");
  }

  private isAbortError(error: unknown): boolean {
    return !!error && typeof error === "object" && "name" in error && error.name === "AbortError";
  }

  private extractContent(data: any): string {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return "";
    const texts: string[] = [];
    for (const part of parts) {
      if (typeof part?.text === "string") texts.push(part.text);
    }
    return texts.join("");
  }

  private extractJson(text: string): string {
    const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = clean.indexOf("{");
    if (start === -1) return clean;

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < clean.length; index += 1) {
      const char = clean[index];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = inString;
        continue;
      }
      if (char === "\"") {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (char === "{") depth += 1;
      if (char === "}") depth -= 1;
      if (depth === 0) return clean.slice(start, index + 1);
    }

    return clean.slice(start);
  }

  private parseRecipeJson(content: string): unknown {
    const json = this.extractJson(content);
    try {
      return JSON.parse(json);
    } catch (error) {
      const repaired = this.repairCommonJsonIssues(json);
      try {
        return JSON.parse(repaired);
      } catch {
        console.error("Bad JSON from Gemini", {
          error: error instanceof Error ? error.message : error,
          preview: json.slice(0, 1200),
        });
        throw new Error("La IA devolvio un JSON invalido. Intentalo de nuevo con una peticion mas concreta.");
      }
    }
  }

  private repairCommonJsonIssues(json: string): string {
    return json
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\u201C\u201D]/g, "\"")
      .replace(/[\u2018\u2019]/g, "'");
  }
}

class AiGatewayRecipeProvider {
  private readonly canonicalizer = new RecipeJsonCanonicalizer();
  private readonly gatewayEnv = new AiGatewayEnvironment();
  private readonly timeoutConfig = new RecipeGenerationTimeoutConfig();

  constructor(private readonly promptBuilder: RecipePromptBuilder) {}

  async generate(req: RecipeRequestBody, budget: RecipeGenerationBudget): Promise<RecipeProviderResult> {
    this.gatewayEnv.ensureAliases();
    this.gatewayEnv.assertConfigured();
    this.gatewayEnv.warnIfLocalGatewayEnvIsMissing();

    const models = this.getModels();
    const errors: string[] = [];
    for (const model of models) {
      if (!budget.canStart(7000)) break;
      try {
        const timeoutMs = this.timeoutForModelAttempt(models.length);
        return await this.generateWithModel(req, budget, model, timeoutMs);
      } catch (error) {
        errors.push(`${model}: ${error instanceof Error ? error.message : String(error)}`);
        if (!this.shouldTryNextModel(error)) throw error;
      }
    }

    throw new Error(`AI Gateway no pudo generar con ningun modelo configurado. ${this.describeModelErrors(errors)}`);
  }

  private async generateWithModel(req: RecipeRequestBody, budget: RecipeGenerationBudget, model: string, desiredTimeoutMs: number): Promise<RecipeProviderResult> {
    try {
      const timeoutMs = budget.timeoutMs(`generar con AI Gateway (${model})`, desiredTimeoutMs, 7000);
      const { text } = await generateText({
        model: this.getLanguageModel(model),
        system: this.promptBuilder.getSystemPrompt(),
        prompt: `${this.promptBuilder.buildUserPrompt(req)}

RESPUESTA OBLIGATORIA: devuelve solo un objeto JSON valido y completo de receta. No uses Markdown, no uses bloque de codigo, no incluyas texto antes o despues del JSON. Nunca omitas ingredients ni steps. Si el modo es thermomix_first, machineInstructions type="thermomix" es obligatorio.`,
        temperature: 0.2,
        maxOutputTokens: this.timeoutConfig.maxOutputTokens(),
        maxRetries: 0,
        timeout: timeoutMs,
      });

      return {
        recipe: this.canonicalizer.normalize(this.parseRecipeJson(text), req),
        provider: "vercel-ai-gateway",
        model,
      };
    } catch (error) {
      if (this.isJsonOrIncompleteError(error) && !this.isTimeoutError(error)) {
        return this.repairWithJsonText(req, budget, model, error);
      }
      if (this.isTimeoutError(error)) {
        throw new Error(`AI Gateway (${model}) ha tardado demasiado. La peticion se ha cancelado antes del limite de Vercel.`);
      }
      throw error;
    }
  }

  private async repairWithJsonText(
    req: RecipeRequestBody,
    budget: RecipeGenerationBudget,
    model: string,
    previousError: unknown,
  ): Promise<RecipeProviderResult> {
    console.error("AI Gateway JSON parse failed; retrying with shorter repair prompt", {
      model,
      error: previousError instanceof Error ? previousError.message : previousError,
    });
    const timeoutMs = budget.timeoutMs("reparar la respuesta de AI Gateway", this.timeoutConfig.aiGatewayRepairMs(), 4000);
    const { text } = await generateText({
      model: this.getLanguageModel(model),
      system: this.promptBuilder.getSystemPrompt(),
      prompt: `${this.promptBuilder.buildUserPrompt(req)}

REPARACION: devuelve un JSON de receta mas corto, completo y parseable. Maximo 6 ingredientes y 6 pasos. Sin Markdown ni texto fuera del JSON. Si el modo es thermomix_first, reescribe la receta para Thermomix y no omitas machineInstructions.`,
      temperature: 0.15,
      maxOutputTokens: this.timeoutConfig.repairMaxOutputTokens(),
      maxRetries: 0,
      timeout: timeoutMs,
    });

    return {
      recipe: this.canonicalizer.normalize(this.parseRecipeJson(text), req),
      provider: "vercel-ai-gateway",
      model,
    };
  }

  private isJsonOrIncompleteError(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return message.includes("json")
      || message.includes("receta incompleta")
      || message.includes("no output generated");
  }

  private isTimeoutError(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return message.includes("timeout")
      || message.includes("aborted")
      || message.includes("tardado demasiado")
      || message.includes("tardando demasiado");
  }

  private getModels(): string[] {
    const configured = [
      process.env.AI_GATEWAY_TEXT_MODEL,
      process.env.AI_GATEWAY_MODEL,
    ].filter((model): model is string => typeof model === "string" && model.trim().length > 0);

    return this.uniqueModels([
      ...configured,
      "xai/grok-4.1-fast-non-reasoning",
      "openai/gpt-4.1-mini",
      "openai/gpt-5-mini",
    ]);
  }

  private timeoutForModelAttempt(modelCount: number): number {
    const configuredTimeoutMs = this.timeoutConfig.aiGatewayMs();
    if (modelCount <= 1) return configuredTimeoutMs;
    return Math.min(configuredTimeoutMs, 12000);
  }

  private uniqueModels(models: string[]): string[] {
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const model of models) {
      const normalized = model.trim();
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      unique.push(normalized);
    }
    return unique;
  }

  private shouldTryNextModel(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (message.includes("api_key") || message.includes("api key") || message.includes("unauthorized") || message.includes("oidc")) {
      return false;
    }
    return message.includes("timeout")
      || message.includes("aborted")
      || message.includes("rate")
      || message.includes("quota")
      || message.includes("free tier")
      || message.includes("paid credits")
      || message.includes("top-up")
      || message.includes("provider")
      || message.includes("gateway")
      || message.includes("model")
      || message.includes("no output")
      || message.includes("json")
      || message.includes("receta incompleta")
      || message.includes("bad request")
      || message.includes("invalid");
  }

  private describeModelErrors(errors: string[]): string {
    return errors
      .map((error) => error.slice(0, 180))
      .join(" | ")
      .slice(0, 420);
  }

  private getLanguageModel(model: string) {
    const apiKey = this.gatewayEnv.getApiKey();
    if (apiKey) return createGateway({ apiKey }).languageModel(model);
    return gateway.languageModel(model);
  }

  private extractJson(text: string): string {
    const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = clean.indexOf("{");
    if (start === -1) return clean;

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < clean.length; index += 1) {
      const char = clean[index];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = inString;
        continue;
      }
      if (char === "\"") {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (char === "{") depth += 1;
      if (char === "}") depth -= 1;
      if (depth === 0) return clean.slice(start, index + 1);
    }

    return clean.slice(start);
  }

  private parseRecipeJson(content: string): unknown {
    const json = this.extractJson(content);
    try {
      return JSON.parse(json);
    } catch (error) {
      const repaired = this.repairCommonJsonIssues(json);
      try {
        return JSON.parse(repaired);
      } catch {
        console.error("Bad JSON from AI Gateway", {
          error: error instanceof Error ? error.message : error,
          preview: json.slice(0, 1200),
        });
        throw new Error("AI Gateway devolvio un JSON invalido.");
      }
    }
  }

  private repairCommonJsonIssues(json: string): string {
    return json
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\u201C\u201D]/g, "\"")
      .replace(/[\u2018\u2019]/g, "'");
  }
}

class CacheKeyBuilder {
  normalize(body: RecipeRequestBody): JsonRecord {
    return {
      schemaVersion: "nutrition-no-weekly-plan-v1",
      mode: body.mode === "fridge" ? "fridge" : "classic",
      mainIngredient: this.norm(body.mainIngredient),
      desiredDish: this.norm(body.desiredDish),
      recipeDetails: this.norm(body.recipeDetails),
      supermarket: this.norm(body.supermarket),
      servings: Number(body.servings ?? 2) || 2,
      measurementUnit: normalizeMeasurementUnit(body.measurementUnit),
      availableTools: this.arr(body.availableTools),
      unavailableTools: this.arr(body.unavailableTools),
      avoidedTools: this.arr(body.avoidedTools),
      dietaryRestrictions: this.arr(body.dietaryRestrictions),
      availableIngredients: this.arr(body.availableIngredients),
      prioritizeFridge: body.prioritizeFridge !== false,
      mealType: body.mealType ?? "",
      language: normalizeAppLanguage(body.language),
    };
  }

  async hash(body: RecipeRequestBody): Promise<string> {
    const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(this.normalize(body))));
    return Array.from(new Uint8Array(buffer)).map((item) => item.toString(16).padStart(2, "0")).join("");
  }

  private norm(value: unknown): string {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  }

  private arr(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    const unique = new Set<string>();
    for (const item of value) {
      const normalized = this.norm(item);
      if (normalized) unique.add(normalized);
    }
    return Array.from(unique).sort();
  }
}

class RecipeCache {
  private readonly keyBuilder = new CacheKeyBuilder();
  private readonly canonicalizer = new RecipeJsonCanonicalizer();

  async get(userId: string, body: RecipeRequestBody): Promise<{ recipe: JsonRecord | null; key: string }> {
    const key = await this.keyBuilder.hash(body);
    const admin = this.createAdminClient();
    const { data, error } = await admin
      .from("recipe_cache")
      .select("data")
      .eq("user_id", userId)
      .eq("prompt_hash", key)
      .maybeSingle();

    if (error) {
      console.error("Vercel recipe cache read failed", { message: error.message });
      return { recipe: null, key };
    }
    if (!data?.data) return { recipe: null, key };

    try {
      return { recipe: this.canonicalizer.normalize(data.data, body), key };
    } catch (error) {
      console.error("Vercel recipe cache ignored invalid data", {
        error: error instanceof Error ? error.message : error,
      });
      return { recipe: null, key };
    }
  }

  async set(userId: string, key: string, recipe: unknown): Promise<void> {
    const title = this.titleOf(recipe);
    const admin = this.createAdminClient();
    const { error } = await admin
      .from("recipe_cache")
      .upsert(
        { user_id: userId, prompt_hash: key, title, data: recipe, created_by: userId },
        { onConflict: "user_id,prompt_hash" },
      );

    if (error) console.error("Vercel recipe cache write failed", { message: error.message });
  }

  private titleOf(recipe: unknown): string {
    if (recipe && typeof recipe === "object" && !Array.isArray(recipe)) {
      const title = (recipe as { title?: unknown }).title;
      if (typeof title === "string" && title.trim()) return title.trim();
    }
    return "Receta generada";
  }

  private createAdminClient() {
    return createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
  }
}

class GenerateRecipeHandler {
  private readonly promptBuilder = new RecipePromptBuilder();
  private readonly reader = new RecipeRequestReader();
  private readonly guard = new SupabaseRecipeGuard();
  private readonly geminiFallbackProvider = new GeminiRecipeProvider(this.promptBuilder);
  private readonly provider = new AiGatewayRecipeProvider(this.promptBuilder);
  private readonly cache = new RecipeCache();
  private readonly detailsValidator = new CulinaryDetailsValidator();
  private readonly timeoutConfig = new RecipeGenerationTimeoutConfig();
  private readonly circuitBreaker = new AiProviderCircuitBreaker();

  async handle(req: any, res: any): Promise<void> {
    const requestId = this.requestId(req);
    const logger = new RecipeGenerationLogger(requestId);
    const budget = new RecipeGenerationBudget(this.timeoutConfig.totalBudgetMs());
    logger.info("request_started", { method: req.method });
    if (req.method !== "POST") {
      this.sendError(res, 405, new Error("Metodo no permitido"), requestId);
      return;
    }

    try {
      this.assertConfigured();
      const body = this.sanitizeRequest(this.reader.read(req));
      this.validateRequest(body);

      const mode = body.mode === "fridge" ? "fridge" : "classic";
      const user = await this.guard.getUser(this.guard.getAuthHeader(req));
      await assertUserRateLimit(user.id, "api:generate-recipe");
      logger.info("request_authorized", { userId: user.id, mode });
      const [access, cached] = await Promise.all([
        this.guard.assertCanGenerate(user.id, mode),
        this.cache.get(user.id, body),
      ]);
      if (cached.recipe) {
        logger.info("cache_hit", { userId: user.id, latencyMs: budget.elapsedMs() });
        this.sendSuccess(res, cached.recipe, {
          requestId,
          cached: true,
          provider: "cache",
          model: "cache",
          fallbackUsed: false,
          latencyMs: budget.elapsedMs(),
        }, body);
        return;
      }

      const generation = await this.generateWithProviderFallback(body, budget, logger);
      const postGenerationTasks: Promise<void>[] = [this.cache.set(user.id, cached.key, generation.recipe)];
      if (!access.isPremium) postGenerationTasks.push(this.guard.incrementUsage(user.id, access.today, mode));
      await Promise.all(postGenerationTasks);
      logger.info("request_completed", {
        userId: user.id,
        provider: generation.provider,
        model: generation.model,
        fallbackUsed: generation.fallbackUsed,
        latencyMs: budget.elapsedMs(),
      });

      this.sendSuccess(res, generation.recipe, {
        requestId,
        cached: false,
        provider: generation.provider,
        model: generation.model,
        fallbackUsed: generation.fallbackUsed,
        latencyMs: budget.elapsedMs(),
      }, body);
    } catch (error) {
      const status = this.statusFor(error);
      logger.error("request_failed", error, {
        status,
        latencyMs: budget.elapsedMs(),
        attempts: error instanceof AiRecipeGenerationError ? error.attempts : undefined,
      });
      this.sendError(res, status, error, requestId);
    }
  }

  private sendSuccess(
    res: any,
    recipe: unknown,
    meta: { requestId: string; cached: boolean; provider: string; model: string; fallbackUsed: boolean; latencyMs: number },
    body?: RecipeRequestBody,
  ): void {
    const recipeRecord = recipe && typeof recipe === "object" && !Array.isArray(recipe) ? recipe as JsonRecord : {};
    const machineInstructions = Array.isArray(recipeRecord.machineInstructions) ? recipeRecord.machineInstructions : [];
    const recipeToolNames = Array.isArray(recipeRecord.tools)
      ? recipeRecord.tools
        .map((tool) => tool && typeof tool === "object" && !Array.isArray(tool) ? String((tool as JsonRecord).name ?? "").trim() : "")
        .filter(Boolean)
      : [];
    const generationMode = buildRecipeGenerationMode(
      Array.isArray(body?.availableTools) && body.availableTools.length > 0
        ? body.availableTools
        : recipeToolNames,
    );
    const normalizedUtensils = generationMode.normalized_utensils.length > 0
      ? generationMode.normalized_utensils
      : recipeToolNames;
    const warnings = machineInstructions.flatMap((instruction) => {
      if (!instruction || typeof instruction !== "object" || Array.isArray(instruction)) return [];
      const data = (instruction as JsonRecord).data;
      if (!data || typeof data !== "object" || Array.isArray(data)) return [];
      return Array.isArray((data as JsonRecord).warnings) ? (data as JsonRecord).warnings : [];
    });

    res.status(200).json({
      ok: true,
      success: true,
      data: {
        recipe,
        machineInstructions,
        machine_instructions: machineInstructions,
      },
      meta: {
        requestId: meta.requestId,
        provider: meta.provider,
        model: meta.model,
        cached: meta.cached,
        fallbackUsed: meta.fallbackUsed,
        latencyMs: meta.latencyMs,
        schemaVersion: "recipe.v1",
        normalizedUtensils,
        normalized_utensils: normalizedUtensils,
        recipeMode: generationMode.recipeMode,
        recipe_mode: generationMode.recipe_mode,
        primaryTool: generationMode.primaryTool,
        primary_tool: generationMode.primary_tool,
        warnings,
      },
      recipe,
      cached: meta.cached,
    });
  }

  private sendError(res: any, status: number, error: unknown, requestId: string): void {
    const generationError = error instanceof AiRecipeGenerationError ? error : null;
    const message = generationError?.userMessage ?? (error instanceof Error ? error.message : "Error interno del servidor");
    const code = this.errorCode(status, error);
    const retryAfterSeconds = this.retryAfterSeconds(status, error);
    const source = this.errorSource(status, error);
    if (retryAfterSeconds) res.setHeader("Retry-After", String(retryAfterSeconds));
    res.status(status).json({
      ok: false,
      success: false,
      error: {
        code,
        message,
        user_message: message,
        retryable: this.isRetryableStatus(status),
        retry_after_seconds: retryAfterSeconds,
        source,
        provider: this.errorProvider(error),
        details: generationError ? {
          stage: "ai_generation",
          fallback_attempted: generationError.attempts.length > 1,
          attempts: generationError.attempts,
        } : undefined,
      },
      meta: { requestId },
      code: status,
      details: this.errorDetails(error),
      message,
    });
  }

  private requestId(req: any): string {
    const header = req?.headers?.["x-vercel-id"] || req?.headers?.["x-request-id"];
    if (typeof header === "string" && header.trim()) return header.trim();
    return `recipe-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  private isProviderRateLimitMessage(message: string): boolean {
    return message.includes("rate-limited")
      || message.includes("rate limited")
      || message.includes("rate limit exceeded")
      || message.includes("free tier")
      || message.includes("paid credits")
      || message.includes("top-up")
      || message.includes("quota")
      || message.includes("too many requests")
      || message.includes("429");
  }

  private errorCode(status: number, error: unknown): string {
    if (error instanceof AiRecipeGenerationError) return error.code;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (status === 401) return "AUTH_REQUIRED";
    if (status === 403) return "PREMIUM_REQUIRED";
    if (sourceForRateLimit(error)) return "RATE_LIMIT_EXCEEDED";
    if (message.includes("limite diario")) return "DAILY_QUOTA_EXCEEDED";
    if (this.isProviderRateLimitMessage(message)) return "RATE_LIMITED";
    if (status === 429) return "RATE_LIMITED";
    if (status === 400) return "INVALID_REQUEST";
    if (message.includes("json")) return "AI_INVALID_OUTPUT";
    if (message.includes("no queda tiempo")) return "AI_TIMEOUT";
    if (message.includes("tardando demasiado")) return "AI_TIMEOUT";
    if (message.includes("ai gateway") || message.includes("gemini") || message.includes("proveedor")) return "AI_PROVIDER_ERROR";
    return status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED";
  }

  private retryAfterSeconds(status: number, error: unknown): number | null {
    const appRetryAfter = retryAfterForRateLimit(error);
    if (appRetryAfter) return appRetryAfter;
    if (error instanceof AiRecipeGenerationError && error.code === "AI_PROVIDER_RATE_LIMITED") return 60;
    if (status === 429) return 60;
    return null;
  }

  private errorSource(status: number, error: unknown): string {
    const rateLimitSource = sourceForRateLimit(error);
    if (rateLimitSource) return rateLimitSource;
    if (error instanceof AiRecipeGenerationError) return "ai_provider";
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("limite diario")) return "daily_quota";
    if (status === 429 && this.isProviderRateLimitMessage(message)) return "ai_provider";
    if (status === 429) return "app";
    return "server";
  }

  private errorProvider(error: unknown): string | null {
    if (error instanceof AiRecipeGenerationError) return error.provider;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("gemini")) return "gemini";
    if (this.isProviderRateLimitMessage(message)) return "vercel-ai-gateway";
    if (message.includes("ai gateway") || message.includes("gateway")) return "vercel-ai-gateway";
    return null;
  }

  private isRetryableStatus(status: number): boolean {
    return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
  }

  private async generateWithProviderFallback(
    body: RecipeRequestBody,
    budget: RecipeGenerationBudget,
    logger: RecipeGenerationLogger,
  ): Promise<RecipeGenerationResult> {
    if (!this.circuitBreaker.canCall("vercel-ai-gateway")) {
      logger.info("provider_circuit_open", this.circuitBreaker.snapshot("vercel-ai-gateway"));
      const circuitError = new Error("AI Gateway circuit open");
      return this.generateWithGeminiFallback(body, budget, logger, [
        this.providerAttempt("vercel-ai-gateway", "circuit_open", 0, circuitError),
      ]);
    }

    const gatewayStartedAt = Date.now();
    try {
      const result = await this.provider.generate(body, budget);
      this.circuitBreaker.recordSuccess("vercel-ai-gateway");
      logger.info("provider_succeeded", {
        provider: result.provider,
        model: result.model,
        fallbackUsed: false,
        latencyMs: budget.elapsedMs(),
      });
      return { ...result, fallbackUsed: false };
    } catch (gatewayError) {
      this.circuitBreaker.recordFailure("vercel-ai-gateway", gatewayError);
      const gatewayAttempt = this.providerAttempt(
        "vercel-ai-gateway",
        "primary_generation",
        Date.now() - gatewayStartedAt,
        gatewayError,
      );
      if (!this.shouldUseGeminiFallback(gatewayError)) throw gatewayError;
      if (!budget.canStart(4000)) {
        throw new AiRecipeGenerationError([
          gatewayAttempt,
          this.providerAttempt(
            "gemini",
            "fallback_skipped_no_budget",
            0,
            new Error("No queda tiempo seguro para iniciar Gemini sin superar el limite de Vercel."),
          ),
        ]);
      }

      logger.error("provider_failed_using_fallback", gatewayError, {
        provider: "vercel-ai-gateway",
        errorCode: gatewayAttempt.errorCode,
        latencyMs: budget.elapsedMs(),
      });
      console.error("AI Gateway failed; using Gemini fallback", {
        error: gatewayError instanceof Error ? gatewayError.message : gatewayError,
      });

      return this.generateWithGeminiFallback(body, budget, logger, [gatewayAttempt]);
    }
  }

  private async generateWithGeminiFallback(
    body: RecipeRequestBody,
    budget: RecipeGenerationBudget,
    logger: RecipeGenerationLogger,
    attempts: ProviderAttemptTrace[],
  ): Promise<RecipeGenerationResult> {
    if (!this.circuitBreaker.canCall("gemini")) {
      logger.info("provider_circuit_open", this.circuitBreaker.snapshot("gemini"));
      throw new AiRecipeGenerationError([
        ...attempts,
        this.providerAttempt("gemini", "circuit_open", 0, new Error("Gemini circuit open")),
      ]);
    }

    const geminiStartedAt = Date.now();
    try {
      const fallback = await this.geminiFallbackProvider.generate(body, budget);
      this.circuitBreaker.recordSuccess("gemini");
      logger.info("provider_succeeded", {
        provider: fallback.provider,
        model: fallback.model,
        fallbackUsed: true,
        latencyMs: budget.elapsedMs(),
      });
      return { ...fallback, fallbackUsed: true };
    } catch (geminiError) {
      this.circuitBreaker.recordFailure("gemini", geminiError);
      const geminiAttempt = this.providerAttempt(
        "gemini",
        "fallback_generation",
        Date.now() - geminiStartedAt,
        geminiError,
      );
      logger.error("fallback_failed", geminiError, {
        provider: "gemini",
        errorCode: geminiAttempt.errorCode,
        latencyMs: budget.elapsedMs(),
      });
      console.error("Gemini fallback failed", {
        error: geminiError instanceof Error ? geminiError.message : geminiError,
      });
      throw new AiRecipeGenerationError([...attempts, geminiAttempt]);
    }
  }

  private providerAttempt(provider: RecipeProviderName, stage: string, durationMs: number, error: unknown): ProviderAttemptTrace {
    const message = error instanceof Error ? error.message : String(error);
    const errorCode = this.providerAttemptCode(message);
    return {
      provider,
      stage,
      durationMs,
      errorCode,
      message: this.safeProviderMessage(message),
      retryable: this.isRetryableProviderError(errorCode),
    };
  }

  private providerAttemptCode(message: string): string {
    const text = message.toLowerCase();
    if (this.isProviderRateLimitMessage(text) || text.includes("demasiadas solicitudes")) return "AI_PROVIDER_RATE_LIMITED";
    if (text.includes("api_key") || text.includes("api key") || text.includes("unauthorized") || text.includes("auth")) return "AI_PROVIDER_AUTH";
    if (text.includes("provider status 400") || text.includes("payload") || text.includes("formato de respuesta")) return "AI_PROVIDER_BAD_REQUEST";
    if (text.includes("provider status 404") || text.includes("modelo no encontrado") || text.includes("model not found")) return "AI_PROVIDER_MODEL_NOT_FOUND";
    if (text.includes("timeout") || text.includes("aborted") || text.includes("tardando demasiado") || text.includes("no queda tiempo")) return "AI_RECIPE_GENERATION_TIMEOUT";
    if (text.includes("json") || text.includes("receta incompleta") || text.includes("no output generated")) return "AI_INVALID_OUTPUT";
    if (text.includes("saturado") || text.includes("provider status") || text.includes("gateway")) return "AI_PROVIDER_UNAVAILABLE";
    return "AI_PROVIDER_ERROR";
  }

  private safeProviderMessage(message: string): string {
    return message
      .replace(/key=([^&\s]+)/gi, "key=[redacted]")
      .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]")
      .slice(0, 240);
  }

  private isRetryableProviderError(code: string): boolean {
    return code === "AI_PROVIDER_RATE_LIMITED"
      || code === "AI_RECIPE_GENERATION_TIMEOUT"
      || code === "AI_INVALID_OUTPUT"
      || code === "AI_PROVIDER_UNAVAILABLE"
      || code === "AI_PROVIDER_BAD_REQUEST"
      || code === "AI_PROVIDER_MODEL_NOT_FOUND"
      || code === "AI_PROVIDER_ERROR";
  }

  private shouldUseGeminiFallback(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return this.isProviderRateLimitMessage(message)
      || message.includes("ai gateway")
      || message.includes("gateway")
      || message.includes("provider")
      || message.includes("proveedor")
      || message.includes("receta incompleta")
      || message.includes("saturado")
      || message.includes("demasiadas solicitudes")
      || message.includes("json invalido")
      || message.includes("tardando demasiado")
      || message.includes("no se pudo contactar");
  }

  private assertConfigured(): void {
    if (!getSupabaseUrl() || !getSupabaseServiceRoleKey() || !this.guard.getAnonKey()) {
      throw new Error("Faltan variables de Supabase en Vercel.");
    }
  }

  private validateRequest(body: RecipeRequestBody): void {
    const mode = body.mode === "fridge" ? "fridge" : "classic";
    const hasMain = typeof body.mainIngredient === "string" && body.mainIngredient.trim().length > 0;
    const hasDish = typeof body.desiredDish === "string" && body.desiredDish.trim().length > 0;
    const hasFridge = Array.isArray(body.availableIngredients) && body.availableIngredients.length > 0;

    if (!hasMain && !hasDish && !(mode === "fridge" && hasFridge)) {
      throw new Error("Indica al menos un ingrediente, un plato deseado, o ingredientes de la nevera.");
    }
  }

  private sanitizeRequest(body: RecipeRequestBody): RecipeRequestBody {
    return {
      mainIngredient: sanitizeText(body.mainIngredient, 140),
      desiredDish: sanitizeText(body.desiredDish, 160),
      recipeDetails: this.detailsValidator.validate(body.recipeDetails),
      supermarket: sanitizeText(body.supermarket, 120),
      servings: sanitizePositiveInteger(body.servings, 2, 1, 20),
      measurementUnit: normalizeMeasurementUnit(body.measurementUnit),
      availableTools: normalizeKitchenToolList(sanitizeTextArray(body.availableTools, 20, 80)),
      unavailableTools: normalizeKitchenToolList(sanitizeTextArray(body.unavailableTools, 20, 80)),
      avoidedTools: normalizeKitchenToolList(sanitizeTextArray(body.avoidedTools, 20, 80)),
      dietaryRestrictions: sanitizeTextArray(body.dietaryRestrictions, 20, 80),
      availableIngredients: sanitizeTextArray(body.availableIngredients, 80, 80),
      prioritizeFridge: body.prioritizeFridge !== false,
      mealType: body.mealType === "breakfast"
        || body.mealType === "lunch"
        || body.mealType === "dinner"
        || body.mealType === "dessert"
        ? body.mealType
        : undefined,
      mode: body.mode === "fridge" ? "fridge" : "classic",
      language: normalizeAppLanguage(body.language),
      aiProvider: body.aiProvider === "ai_gateway" ? "ai_gateway" : "auto",
    };
  }

  private statusFor(error: unknown): number {
    if (error instanceof AiRecipeGenerationError) return error.httpStatus;
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) return rateLimitStatus;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("unauthorized")) return 401;
    if (message.includes("limite diario")) return 429;
    if (message.includes("demasiadas solicitudes")) return 429;
    if (this.isProviderRateLimitMessage(message)) return 429;
    if (message.includes("saturado temporalmente")) return 503;
    if (message.includes("temporalmente deshabilitado")) return 503;
    if (message.includes("no queda tiempo")) return 503;
    if (message.includes("tardando demasiado")) return 503;
    if (message.includes("no se pudo contactar con gemini")) return 503;
    if (message.includes("receta incompleta")) return 502;
    if (message.includes("json invalido")) return 502;
    if (message.includes("ai gateway")) return 502;
    if (message.includes("proveedor de ia")) return 502;
    if (message.includes("premium")) return 403;
    if (message.includes("indica al menos")) return 400;
    if (message.includes("detalles")) return 400;
    if (error instanceof Error && (error as any).status) return (error as any).status;
    return 500;
  }

  private errorDetails(error: unknown): string {
    if (error instanceof AiRecipeGenerationError) {
      return JSON.stringify({
        code: error.code,
        attempts: error.attempts,
      });
    }
    if (!(error instanceof Error)) return "";
    const message = error.message.toLowerCase();
    if (message.includes("faltan variables de supabase")) {
      return "Configura SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y SUPABASE_PUBLISHABLE_KEY/SUPABASE_ANON_KEY en Vercel.";
    }
    if (message.includes("falta gemini_api_key")) {
      return "Configura GEMINI_API_KEY como secreto del backend.";
    }
    return error.stack?.split("\n").slice(0, 2).join("\n") ?? "";
  }
}

const handler = new GenerateRecipeHandler();

export const generateRecipeTestUtils = {
  RecipeJsonCanonicalizer,
  RecipePromptBuilder,
};

export default async function generateRecipe(req: any, res: any) {
  if (!guardCors(req, res)) return;
  await handler.handle(req, res);
}
