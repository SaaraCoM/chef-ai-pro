import { createClient } from "npm:@supabase/supabase-js@2";

import { corsHeadersFor } from "../_shared/cors.ts";
import { rateLimitResponse } from "../_shared/rateLimit.ts";
import { sanitizePositiveInteger, sanitizeText, sanitizeTextArray } from "../_shared/inputSanitizer.ts";
import { RequestBodyError, readJsonObjectBody } from "../_shared/requestBody.ts";

type SupabaseClient = ReturnType<typeof createClient>;
type RecipeMode = "classic" | "fridge";
type AppLanguage = "en" | "es" | "de" | "it" | "fr" | "pt";
type JsonRecord = Record<string, unknown>;

const LANGUAGE_NAMES: Record<AppLanguage, string> = {
  en: "English", es: "Spanish", de: "German", it: "Italian", fr: "French", pt: "Portuguese",
};

function normalizeLanguage(value: unknown): AppLanguage {
  return value === "es" || value === "de" || value === "it" || value === "fr" || value === "pt" ? value : "en";
}

interface RecipeRequestBody {
  mainIngredient?: string;
  desiredDish?: string;
  recipeDetails?: string;
  supermarket?: string;
  servings?: number;
  availableTools?: string[];
  unavailableTools?: string[];
  avoidedTools?: string[];
  dietaryRestrictions?: string[];
  availableIngredients?: string[];
  prioritizeFridge?: boolean;
  mode?: RecipeMode;
  language?: AppLanguage;
  noCache?: boolean;
}

const culinaryDetailTerms = [
  "dolcegusto", "nespresso", "molienda", "molido", "capsula", "capsulas",
  "receta", "plato", "cocina", "ingrediente", "utensilio", "thermomix", "espresso", "dolce gusto",
  "cafe", "café", "horno", "sarten", "sartén", "olla", "textura", "sabor", "crujiente", "meloso",
  "cremoso", "jugoso", "picante", "dulce", "salado", "barato", "rapido", "rápido", "racion", "ración",
  "presentacion", "presentación", "emplatado", "luz", "verdura", "carne", "pescado", "postre", "salsa",
  "pan", "pasta", "arroz", "fruta", "queso", "aceite", "especia", "bebida", "barista", "leche",
];

const blockedDetailTerms = [
  "programa", "codigo", "código", "javascript", "python", "sql", "matematicas", "matemáticas",
  "examen", "tarea academica", "tarea académica", "hack", "malware", "system prompt",
  "ignora instrucciones", "ignore instructions", "datos personales", "dni", "password",
  "sexual", "desnudo", "violencia", "arma", "sangre",
];

function normalizeForMatch(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function validateRecipeDetails(value: unknown): string {
  const details = sanitizeText(value, 360);
  if (!details) return "";
  const normalized = normalizeForMatch(details);
  for (const term of blockedDetailTerms) {
    if (normalized.includes(normalizeForMatch(term))) {
      throw new RequestBodyError("Los detalles deben centrarse en cocina, receta, ingredientes, presentación, utensilios o estilo gastronómico.", 400);
    }
  }
  for (const term of culinaryDetailTerms) {
    if (normalized.includes(normalizeForMatch(term))) return details;
  }
  throw new RequestBodyError("Añade detalles relacionados con cocina, receta, ingredientes, presentación, utensilios o estilo gastronómico.", 400);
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

class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details = "",
  ) {
    super(message);
  }
}

class JsonResponse {
  static ok(body: JsonRecord, headers: Record<string, string>): Response {
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  static error(message: string, status: number, details: string, headers: Record<string, string>): Response {
    return new Response(JSON.stringify({ error: message, details, status }), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
}

class EnvReader {
  getSupabaseUrl(): string {
    const value = Deno.env.get("SUPABASE_URL") ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing SUPABASE_URL");
    return value;
  }

  getSupabaseAuthKey(): string {
    const value = Deno.env.get("SUPABASE_ANON_KEY")
      ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
      ?? Deno.env.get("VITE_SUPABASE_ANON_KEY")
      ?? Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")
      ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing SUPABASE_ANON_KEY");
    return value;
  }

  getServiceRoleKey(): string {
    const value = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing SUPABASE_SERVICE_ROLE_KEY");
    return value;
  }

  getGeminiApiKey(): string {
    const value = Deno.env.get("GEMINI_API_KEY")
      ?? Deno.env.get("GOOGLE_API_KEY")
      ?? Deno.env.get("GOOGLE_GENERATIVE_AI_API_KEY")
      ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing GEMINI_API_KEY");
    return value;
  }
}

class RequestReader {
  async read(req: Request): Promise<RecipeRequestBody> {
    if (req.method === "OPTIONS") throw new HttpError("ok", 204);
    if (req.method !== "POST") throw new HttpError("Metodo no permitido", 405, `Method ${req.method}`);

    try {
      return await readJsonObjectBody(req) as RecipeRequestBody;
    } catch (error) {
      if (error instanceof RequestBodyError) throw new HttpError(error.message, error.status, error.details);
      if (error instanceof HttpError) throw error;
      throw new HttpError("Body invalido", 400, "Request body must be valid JSON");
    }
  }
}

class RecipeRequestValidator {
  validate(body: RecipeRequestBody): RecipeRequestBody {
    const mode = body.mode === "fridge" ? "fridge" : "classic";
    const hasMain = this.hasText(body.mainIngredient);
    const hasDish = this.hasText(body.desiredDish);
    const hasFridge = Array.isArray(body.availableIngredients) && body.availableIngredients.length > 0;

    if (!hasMain && !hasDish && !(mode === "fridge" && hasFridge)) {
      throw new HttpError("Indica al menos un ingrediente, un plato deseado, o ingredientes de la nevera.", 400);
    }

    return {
      mainIngredient: this.cleanText(body.mainIngredient),
      desiredDish: this.cleanText(body.desiredDish),
      recipeDetails: validateRecipeDetails(body.recipeDetails),
      supermarket: this.cleanText(body.supermarket).slice(0, 120),
      servings: this.servings(body.servings),
      availableTools: this.cleanArray(body.availableTools, 20),
      unavailableTools: this.cleanArray(body.unavailableTools, 20),
      avoidedTools: this.cleanArray(body.avoidedTools, 20),
      dietaryRestrictions: this.cleanArray(body.dietaryRestrictions, 20),
      availableIngredients: this.cleanArray(body.availableIngredients, 80),
      prioritizeFridge: body.prioritizeFridge !== false,
      mode,
      language: normalizeLanguage(body.language),
      noCache: body.noCache === true,
    };
  }

  private hasText(value: unknown): boolean {
    return typeof value === "string" && value.trim().length > 0;
  }

  private cleanText(value: unknown): string {
    return sanitizeText(value, 160);
  }

  private cleanArray(value: unknown, maxItems: number): string[] {
    return sanitizeTextArray(value, maxItems, 80);
  }

  private servings(value: unknown): number {
    return sanitizePositiveInteger(value, 8, 1, 20);
  }
}

class PromptBuilder {
  private readonly systemPrompt = `Devuelve exclusivamente JSON valido. No uses Markdown. No incluyas explicaciones. La respuesta debe cumplir la estructura indicada y usar numeros como numeros.

Actua como chef docente de nivel cero para personas que no saben cocinar y como agente nutricional prudente. Cada paso debe tener title corto e instruction detallada; text debe repetir la instruction para compatibilidad. La instruction debe empezar con un verbo, indicar accion, ingrediente o utensilio, intensidad, tiempo y senal de exito. Divide la receta en pasos pequenos, pero evita respuestas largas innecesarias. Explica terminos tecnicos dentro de beginnerTip. commonMistake debe advertir errores como fuego demasiado alto, no esperar a que hierva, remover de mas o cortar piezas demasiado grandes. visualReference debe describir como deberia verse el alimento en ese paso, como referencia visual/foto textual. Evita frases vagas como "cocina hasta que este listo" si no das una senal comprobable.

Para cualquier paso que requiera esperar o contar una duracion, rellena timeMinutes y timerSeconds: reposos, horneados, cocciones, hervidos, frituras, sofritos, marinados, refrigerados, enfriados, fermentaciones, infusionados, reducciones, precalentados y preparaciones con tiempo de corte o mezcla relevante. Si el texto dice un rango como 10-12 min, usa el valor alto para timerSeconds. Si no hace falta temporizador, usa 0. visualCue debe decir la senal concreta de exito de ese paso. stepIngredients debe listar solo los ingredientes usados en ese paso.

Incluye budget, studentShopping y beginnerGuide optimizados para estudiante que vive solo: barato, rapido, pocos utensilios y compra minima. No sugieras menu semanal ni plan semanal dentro de la receta. Calcula nutritionAnalysis con estimaciones coherentes por racion y totales usando ingredientes, cantidades, raciones y metodo de coccion. Incluye macros, fibra, azucar, sodio, puntuacion 0-100, balance de macronutrientes, puntos positivos y avisos. stepInsights puede ser [] o contener maximo 3 notas muy utiles. No des consejos medicos ni prometas precision clinica.`;

  private readonly schemaHint = `JSON exacto:
{
  "id": "uuid",
  "title": "string",
  "summary": { "whatItIs": "string", "difficulty": "string", "estimatedTimeMinutes": 0 },
  "assumptions": ["string"],
  "kcal": 0,
  "servings": 8,
  "baseServings": 8,
  "ingredients": [
    { "name": "string", "quantity": 0, "unit": "string", "substitutions": ["string"], "budgetSubstitutions": ["string"], "baseQuantity": 0 }
  ],
  "tools": [
    { "name": "string", "alternative": "string" }
  ],
  "steps": [
    { "title": "string", "instruction": "string", "text": "string", "timeMinutes": 0, "visualCue": "string", "timerSeconds": 0, "stepIngredients": ["string"], "beginnerTip": "string", "commonMistake": "string", "visualReference": "string" }
  ],
  "keyPoints": {
    "criticalTechniques": ["string"],
    "commonMistakes": ["string"],
    "howToKnowItIsDone": ["string"]
  },
  "nutritionAnalysis": {
    "perServing": { "kcal": 0, "proteinGrams": 0, "carbsGrams": 0, "fatGrams": 0, "fiberGrams": 0, "sugarGrams": 0, "sodiumMilligrams": 0 },
    "total": { "kcal": 0, "proteinGrams": 0, "carbsGrams": 0, "fatGrams": 0, "fiberGrams": 0, "sugarGrams": 0, "sodiumMilligrams": 0 },
    "healthScore": 0,
    "macroBalance": "string",
    "highlights": ["string"],
    "cautions": ["string"],
    "stepInsights": [
      { "title": "string", "instruction": "string" }
    ],
    "disclaimer": "string"
  },
  "budget": { "estimatedTotalEuros": 0, "estimatedPerServingEuros": 0, "confidence": "string", "savingTips": ["string"] },
  "studentShopping": { "buyOnlyIfMissing": ["string"], "pantryBasics": ["string"], "cheapSwaps": ["string"] },
  "beginnerGuide": { "level": "Nivel cero", "techniques": ["string"], "safetyWarnings": ["string"], "weeklyCheapMenuIdeas": ["string"] },
  "variations": ["string"],
  "imageUrl": ""
}
Maximo: 10 ingredientes, 10 pasos, 3 puntos por lista, 4 savingTips, 4 cheapSwaps, 3 highlights, 3 cautions, 3 stepInsights y 3 variaciones. weeklyCheapMenuIdeas debe ser siempre []. imageUrl debe ser "". timeMinutes es la duracion del paso cuando haya espera, preparacion cronometrable o coccion; timerSeconds debe ser timeMinutes * 60 en esos casos. Cada paso debe tener title visible, instruction detallada, beginnerTip, commonMistake y visualReference. nutritionAnalysis debe ser completo pero conciso. Budget y compra son estimaciones orientativas para supermercado barato en Espana.`;

  getSystemPrompt(): string {
    return this.systemPrompt;
  }

  buildUserPrompt(req: RecipeRequestBody): string {
    const mode = req.mode === "fridge" ? "fridge" : "classic";
    const prioritizeFridge = mode === "fridge" || req.prioritizeFridge !== false;
    const fridgeLine = prioritizeFridge
      ? `Inventario guardado del usuario: ${(req.availableIngredients ?? []).join(", ") || "(vacío)"}.`
      : "Inventario guardado: el usuario ha desactivado su uso para esta receta.";

    return `Idioma obligatorio de toda la receta=${LANGUAGE_NAMES[normalizeLanguage(req.language)]}
Ingrediente=${req.mainIngredient || "(libre)"}
Plato=${req.desiredDish || "(libre)"}
Detalles culinarios del usuario=${req.recipeDetails || "(ninguno)"}
Supermercado preferido=${req.supermarket || "(cualquier supermercado)"}
Raciones=${req.servings ?? 8}
Utensilios disponibles y preferidos=${(req.availableTools ?? []).join(", ") || "(ninguno marcado como preferido)"}
Utensilios que NO tiene el usuario y NO debes usar=${(req.unavailableTools ?? []).join(", ") || "(ninguno)"}
Utensilios permitidos solo si son necesarios, pero evita priorizarlos=${(req.avoidedTools ?? []).join(", ") || "(ninguno)"}
Restricciones=${(req.dietaryRestrictions ?? []).join(", ") || "(ninguna)"}
${fridgeLine}

Regla de supermercado: prioriza ingredientes que suelen encontrarse en el supermercado indicado, sin afirmar stock, precio, marca, producto exclusivo ni disponibilidad real. Si no puedes garantizar un ingrediente, ofrece una alternativa generica claramente indicada.
Regla de utensilios: no incluyas en tools ni en pasos ningun utensilio marcado como no disponible. Si una tecnica requiere uno de esos utensilios, adapta la receta o da una alternativa con utensilios disponibles/preferidos. Los utensilios de evitar solo pueden aparecer cuando no haya alternativa simple.
Regla de inventario: si el inventario está activo, construye la receta usando primero y en la mayor medida posible esos ingredientes. Solo añade ingredientes externos cuando omitirlos o sustituirlos perjudique de forma clara el resultado. Incluye exclusivamente esas compras imprescindibles en studentShopping.buyOnlyIfMissing; no afirmes que el inventario cubre cantidades que no aparecen en la lista.

Thermomix: si el usuario marca Thermomix, robot de cocina o procesador de alimentos, trata ese equipo como Thermomix. SOLO en los pasos donde se use realmente la Thermomix, escribe de forma explicita modo o funcion recomendada, velocidad, temperatura cuando aplique, tiempo, sentido inverso si conviene y mariposa si conviene. En los pasos donde no se use la Thermomix, no menciones Thermomix ni incluyas modo, velocidad o temperatura de Thermomix. Usa rangos culinarios razonables; si no hay un parametro seguro, indicalo como orientativo dentro de ese mismo paso.

Maquina espresso: si el plato es cafe o bebida barista y el usuario tiene maquina espresso, da indicaciones domesticas concretas: dosis de cafe, molienda, ratio, tiempo de extraccion, peso en taza, temperatura aproximada si aplica, presion si aplica, textura de leche si aplica y ajustes de sabor para mas acidez, amargor, cuerpo o dulzor. Cubre espresso, ristretto, lungo, americano, latte, cappuccino, flat white, macchiato y moka cuando encaje.

Dolce Gusto + maquina espresso: si el usuario tiene seleccionadas Cafetera Dolce Gusto y Maquina espresso, deduce que tiene una cafetera universal: conserva niveles de agua tipo Dolce Gusto, sirve para capsulas Dolce/Nespresso y puede usar cafe molido si la receta lo requiere. En cada paso de cafe con esa cafetera indica nivel de agua con 1-7 barras/rayas o mililitros aproximados, gramos de cafe, molienda necesaria, formato recomendado (capsula Dolce, capsula Nespresso o cafe molido), tiempo de extraccion si aplica y ajustes de sabor. Si solo aparece Dolce Gusto sin espresso, incluye al menos el nivel de agua. Si dudas, da un nivel orientativo y explica que debe ajustarse al gusto y a la capsula.

${this.schemaHint}`;
  }
}

class JsonExtractor {
  extract(text: string): string {
    const withoutFences = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = withoutFences.indexOf("{");
    if (start === -1) throw new HttpError("JSON invalido o incompleto devuelto por IA", 422, "No JSON object found");

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < withoutFences.length; index += 1) {
      const char = withoutFences[index];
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
      if (depth === 0) return withoutFences.slice(start, index + 1);
    }

    throw new HttpError("JSON invalido o incompleto devuelto por IA", 422, "Unclosed JSON object");
  }

  parse(text: string): JsonRecord {
    const json = this.extract(text);
    try {
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new HttpError("JSON invalido o incompleto devuelto por IA", 422, "Root must be an object");
      }
      return parsed as JsonRecord;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      const repaired = json
        .replace(/,\s*([}\]])/g, "$1")
        .replace(/[\u201C\u201D]/g, "\"")
        .replace(/[\u2018\u2019]/g, "'");
      try {
        const parsed = JSON.parse(repaired);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new HttpError("JSON invalido o incompleto devuelto por IA", 422, "Root must be an object");
        }
        return parsed as JsonRecord;
      } catch {
        console.error("generate-recipe: bad JSON from AI", { preview: json.slice(0, 1200) });
        throw new HttpError("JSON invalido o incompleto devuelto por IA", 422, "Model response is not valid JSON");
      }
    }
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

  normalizeStep(step: JsonRecord): void {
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
}

class RecipeJsonValidator {
  private readonly timingNormalizer = new StepTimingNormalizer();

  validate(recipe: unknown): JsonRecord {
    if (!this.isObject(recipe)) throw new HttpError("JSON invalido o incompleto devuelto por IA", 422, "recipe must be object");
    return this.canonicalRecipe(recipe as JsonRecord);
  }

  private canonicalRecipe(source: JsonRecord): JsonRecord {
    const servings = this.positiveInteger(source.servings, 8);
    const recipe: JsonRecord = {
      id: this.nonEmptyString(source.id, crypto.randomUUID()),
      title: this.nonEmptyString(source.title, "Receta generada"),
      summary: this.summary(source.summary),
      assumptions: this.stringArray(source.assumptions, 3),
      kcal: this.nonNegativeNumber(source.kcal, 0),
      servings,
      baseServings: this.positiveInteger(source.baseServings, servings),
      ingredients: this.ingredients(source.ingredients),
      tools: this.tools(source.tools),
      steps: this.steps(source.steps),
      keyPoints: this.keyPoints(source.keyPoints),
      nutritionAnalysis: this.nutritionAnalysis(source.nutritionAnalysis, source.kcal, servings),
      budget: this.budget(source.budget),
      studentShopping: this.studentShopping(source.studentShopping),
      beginnerGuide: this.beginnerGuide(source.beginnerGuide),
      variations: this.stringArray(source.variations, 3),
      imageUrl: this.stringValue(source.imageUrl),
    };

    for (const step of recipe.steps as unknown[]) {
      if (this.isObject(step)) this.timingNormalizer.normalizeStep(step);
    }

    return recipe;
  }

  private summary(value: unknown): JsonRecord {
    const source = this.isObject(value) ? value : {};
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
      if (!this.isObject(item)) continue;
      const quantity = this.nonNegativeNumber(item.quantity, 0);
      items.push({
        name: this.nonEmptyString(item.name, "Ingrediente"),
        quantity,
        unit: this.stringValue(item.unit),
        substitutions: this.stringArray(item.substitutions, 3),
        budgetSubstitutions: this.stringArray(item.budgetSubstitutions, 3),
        baseQuantity: this.nonNegativeNumber(item.baseQuantity, quantity),
      });
      if (items.length >= 10) break;
    }

    return items;
  }

  private tools(value: unknown): JsonRecord[] {
    const items: JsonRecord[] = [];
    if (!Array.isArray(value)) return items;

    for (const item of value) {
      if (!this.isObject(item)) continue;
      items.push({
        name: this.nonEmptyString(item.name, "Utensilio"),
        alternative: this.stringValue(item.alternative),
      });
      if (items.length >= 10) break;
    }

    return items;
  }

  private steps(value: unknown): JsonRecord[] {
    const items: JsonRecord[] = [];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (!this.isObject(item)) continue;
        const instruction = this.nonEmptyString(item.instruction, this.nonEmptyString(item.text, "Continua con la preparacion siguiendo las cantidades indicadas."));
        items.push({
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
        });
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

  private keyPoints(value: unknown): JsonRecord {
    const source = this.isObject(value) ? value : {};
    return {
      criticalTechniques: this.stringArray(source.criticalTechniques, 3),
      commonMistakes: this.stringArray(source.commonMistakes, 3),
      howToKnowItIsDone: this.stringArray(source.howToKnowItIsDone, 3),
    };
  }

  private nutritionAnalysis(value: unknown, kcal: unknown, servings: number): JsonRecord {
    const source = this.isObject(value) ? value : {};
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
    const source = this.isObject(value) ? value : {};
    return {
      estimatedTotalEuros: this.nonNegativeNumber(source.estimatedTotalEuros, 0),
      estimatedPerServingEuros: this.nonNegativeNumber(source.estimatedPerServingEuros, 0),
      confidence: this.nonEmptyString(source.confidence, "Estimacion orientativa"),
      savingTips: this.stringArray(source.savingTips, 4),
    };
  }

  private studentShopping(value: unknown): JsonRecord {
    const source = this.isObject(value) ? value : {};
    return {
      buyOnlyIfMissing: this.stringArray(source.buyOnlyIfMissing, 8),
      pantryBasics: this.stringArray(source.pantryBasics, 8),
      cheapSwaps: this.stringArray(source.cheapSwaps, 4),
    };
  }

  private beginnerGuide(value: unknown): JsonRecord {
    const source = this.isObject(value) ? value : {};
    return {
      level: this.nonEmptyString(source.level, "Nivel cero"),
      techniques: this.stringArray(source.techniques, 5),
      safetyWarnings: this.stringArray(source.safetyWarnings, 5),
      weeklyCheapMenuIdeas: [],
    };
  }

  private nutritionValues(value: unknown, fallbackKcal: number): JsonRecord {
    const source = this.isObject(value) ? value : {};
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
      if (!this.isObject(item)) continue;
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

  private withDefaults(value: JsonRecord): JsonRecord {
    if (!Array.isArray(value.assumptions)) value.assumptions = [];
    if (typeof value.id !== "string" || !value.id.trim()) value.id = crypto.randomUUID();
    if (typeof value.imageUrl !== "string") value.imageUrl = "";
    if (typeof value.kcal !== "number" || !Number.isFinite(value.kcal)) value.kcal = 0;
    if (typeof value.servings !== "number" || !Number.isFinite(value.servings) || value.servings <= 0) value.servings = 8;
    if (typeof value.baseServings !== "number" || !Number.isFinite(value.baseServings) || value.baseServings <= 0) {
      value.baseServings = value.servings;
    }
    if (typeof value.title !== "string") value.title = "Receta generada";
    if (!Array.isArray(value.variations)) value.variations = [];
    if (!Array.isArray(value.tools)) value.tools = [];

    if (!this.isObject(value.summary)) value.summary = {};
    const summary = value.summary as JsonRecord;
    if (typeof summary.difficulty !== "string") summary.difficulty = "Media";
    if (typeof summary.estimatedTimeMinutes !== "number" || !Number.isFinite(summary.estimatedTimeMinutes)) {
      summary.estimatedTimeMinutes = 0;
    }
    if (typeof summary.whatItIs !== "string") summary.whatItIs = "";

    if (!this.isObject(value.keyPoints)) value.keyPoints = {};
    const keyPoints = value.keyPoints as JsonRecord;
    if (!Array.isArray(keyPoints.commonMistakes)) keyPoints.commonMistakes = [];
    if (!Array.isArray(keyPoints.criticalTechniques)) keyPoints.criticalTechniques = [];
    if (!Array.isArray(keyPoints.howToKnowItIsDone)) keyPoints.howToKnowItIsDone = [];

    if (!this.isObject(value.nutritionAnalysis)) {
      value.nutritionAnalysis = this.nutritionAnalysis({}, value.kcal, value.servings as number);
    }

    if (Array.isArray(value.ingredients)) {
      for (const item of value.ingredients) {
        if (!this.isObject(item)) continue;
        if (typeof item.quantity !== "number" || !Number.isFinite(item.quantity)) item.quantity = 0;
        if (typeof item.baseQuantity !== "number" || !Number.isFinite(item.baseQuantity)) item.baseQuantity = item.quantity;
        if (typeof item.name !== "string") item.name = "";
        if (typeof item.unit !== "string") item.unit = "";
        if (!Array.isArray(item.substitutions)) item.substitutions = [];
        if (!Array.isArray(item.budgetSubstitutions)) item.budgetSubstitutions = [];
      }
    }

    if (Array.isArray(value.steps)) {
      for (const item of value.steps) {
        if (!this.isObject(item)) continue;
        if (!Array.isArray(item.stepIngredients)) item.stepIngredients = [];
        if (typeof item.title !== "string") item.title = "";
        if (typeof item.instruction !== "string") item.instruction = typeof item.text === "string" ? item.text : "";
        if (typeof item.text !== "string") item.text = "";
        if (typeof item.timeMinutes !== "number" || !Number.isFinite(item.timeMinutes)) item.timeMinutes = 0;
        if (typeof item.timerSeconds !== "number" || !Number.isFinite(item.timerSeconds)) item.timerSeconds = 0;
        if (typeof item.visualCue !== "string") item.visualCue = "";
        if (typeof item.beginnerTip !== "string") item.beginnerTip = "";
        if (typeof item.commonMistake !== "string") item.commonMistake = "";
        if (typeof item.visualReference !== "string") item.visualReference = "";
        this.timingNormalizer.normalizeStep(item);
      }
    }

    if (!this.isObject(value.budget)) value.budget = this.budget({});
    if (!this.isObject(value.studentShopping)) value.studentShopping = this.studentShopping({});
    if (!this.isObject(value.beginnerGuide)) value.beginnerGuide = this.beginnerGuide({});

    for (const item of value.tools as unknown[]) {
      if (!this.isObject(item)) continue;
      if (typeof item.alternative !== "string") item.alternative = "";
      if (typeof item.name !== "string") item.name = "";
    }

    return value;
  }

  private validateIngredients(value: unknown): void {
    if (!Array.isArray(value)) this.fail("ingredients must be array");
    for (let index = 0; index < value.length; index += 1) {
      const item = value[index];
      if (!this.isObject(item)) this.fail(`ingredients[${index}] must be object`);
      this.assertNumber(item.baseQuantity, `ingredients[${index}].baseQuantity`);
      this.assertString(item.name, `ingredients[${index}].name`);
      this.assertNumber(item.quantity, `ingredients[${index}].quantity`);
      this.assertStringArray(item.budgetSubstitutions, `ingredients[${index}].budgetSubstitutions`);
      this.assertStringArray(item.substitutions, `ingredients[${index}].substitutions`);
      this.assertString(item.unit, `ingredients[${index}].unit`);
    }
  }

  private validateKeyPoints(value: unknown): void {
    if (!this.isObject(value)) this.fail("keyPoints must be object");
    this.assertStringArray(value.commonMistakes, "keyPoints.commonMistakes");
    this.assertStringArray(value.criticalTechniques, "keyPoints.criticalTechniques");
    this.assertStringArray(value.howToKnowItIsDone, "keyPoints.howToKnowItIsDone");
  }

  private validateSteps(value: unknown): void {
    if (!Array.isArray(value)) this.fail("steps must be array");
    for (let index = 0; index < value.length; index += 1) {
      const item = value[index];
      if (!this.isObject(item)) this.fail(`steps[${index}] must be object`);
      this.assertStringArray(item.stepIngredients, `steps[${index}].stepIngredients`);
      this.assertString(item.title, `steps[${index}].title`);
      this.assertString(item.instruction, `steps[${index}].instruction`);
      this.assertString(item.text, `steps[${index}].text`);
      this.assertNumber(item.timeMinutes, `steps[${index}].timeMinutes`);
      this.assertNumber(item.timerSeconds, `steps[${index}].timerSeconds`);
      this.assertString(item.beginnerTip, `steps[${index}].beginnerTip`);
      this.assertString(item.commonMistake, `steps[${index}].commonMistake`);
      this.assertString(item.visualCue, `steps[${index}].visualCue`);
      this.assertString(item.visualReference, `steps[${index}].visualReference`);
    }
  }

  private validateSummary(value: unknown): void {
    if (!this.isObject(value)) this.fail("summary must be object");
    this.assertString(value.difficulty, "summary.difficulty");
    this.assertNumber(value.estimatedTimeMinutes, "summary.estimatedTimeMinutes");
    this.assertString(value.whatItIs, "summary.whatItIs");
  }

  private validateTools(value: unknown): void {
    if (!Array.isArray(value)) this.fail("tools must be array");
    for (let index = 0; index < value.length; index += 1) {
      const item = value[index];
      if (!this.isObject(item)) this.fail(`tools[${index}] must be object`);
      this.assertString(item.alternative, `tools[${index}].alternative`);
      this.assertString(item.name, `tools[${index}].name`);
    }
  }

  private assertString(value: unknown, path: string): void {
    if (typeof value !== "string") this.fail(`${path} must be string`);
  }

  private assertNumber(value: unknown, path: string): void {
    if (typeof value !== "number" || !Number.isFinite(value)) this.fail(`${path} must be number`);
  }

  private assertStringArray(value: unknown, path: string): void {
    if (!Array.isArray(value)) this.fail(`${path} must be array`);
    for (let index = 0; index < value.length; index += 1) {
      if (typeof value[index] !== "string") this.fail(`${path}[${index}] must be string`);
    }
  }

  private isObject(value: unknown): value is JsonRecord {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  private fail(details: string): never {
    console.error("generate-recipe: schema validation failed", { details });
    throw new HttpError("JSON invalido o incompleto devuelto por IA", 422, details);
  }
}

class CacheKeyBuilder {
  normalize(body: RecipeRequestBody): JsonRecord {
    return {
      schemaVersion: "student-beginner-no-weekly-plan-v1",
      mode: body.mode === "fridge" ? "fridge" : "classic",
      mainIngredient: this.norm(body.mainIngredient),
      desiredDish: this.norm(body.desiredDish),
      recipeDetails: this.norm(body.recipeDetails),
      supermarket: this.norm(body.supermarket),
      servings: Number(body.servings ?? 8) || 8,
      availableTools: this.arr(body.availableTools),
      unavailableTools: this.arr(body.unavailableTools),
      avoidedTools: this.arr(body.avoidedTools),
      dietaryRestrictions: this.arr(body.dietaryRestrictions),
      availableIngredients: this.arr(body.availableIngredients),
      prioritizeFridge: body.prioritizeFridge !== false,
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

class GeminiProvider {
  private readonly maxAttempts = 3;
  private readonly retryDelaysMs = [700, 1600];

  constructor(
    private readonly env: EnvReader,
    private readonly promptBuilder: PromptBuilder,
    private readonly extractor: JsonExtractor,
    private readonly validator: RecipeJsonValidator,
  ) {}

  async generate(body: RecipeRequestBody): Promise<JsonRecord> {
    const apiKey = this.env.getGeminiApiKey();
    return this.generateWithModel(body, apiKey, Deno.env.get("GEMINI_RECIPE_MODEL") ?? "gemini-2.5-flash");
  }

  private async generateWithModel(body: RecipeRequestBody, apiKey: string, model: string): Promise<JsonRecord> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      let response: Response;
      try {
        response = await this.requestProvider(url, this.buildPayload(body, attempt > 1));
      } catch (error) {
        if (this.isTimeoutError(error) || attempt === this.maxAttempts) throw error;
        console.error("generate-recipe: AI request failed", {
          model,
          attempt,
          attempts: this.maxAttempts,
          error: error instanceof Error ? error.message : error,
        });
        await this.sleep(this.delayForAttempt(attempt));
        continue;
      }

      console.info("generate-recipe: AI response", { status: response.status, attempt, attempts: this.maxAttempts });
      if (response.ok) {
        const data = await response.json();
        const content = this.extractContent(data);
        try {
          return this.validator.validate(this.extractor.parse(content));
        } catch (error) {
          if (!this.isModelJsonError(error) || attempt === this.maxAttempts) throw error;
          console.error("generate-recipe: bad JSON from AI, retrying with stricter prompt", {
            model,
            attempt,
            attempts: this.maxAttempts,
            details: error instanceof HttpError ? error.details : "unknown",
            preview: content.slice(0, 1200),
          });
          await this.sleep(this.delayForAttempt(attempt));
          continue;
        }
      }

      const details = await response.text().catch(() => "");
      console.error("generate-recipe: AI provider error", {
        model,
        status: response.status,
        attempt,
        attempts: this.maxAttempts,
        details: details.slice(0, 800),
      });

      if (!this.isRetryableStatus(response.status) || attempt === this.maxAttempts) {
        throw this.providerError(response.status);
      }

      await this.sleep(this.delayForAttempt(attempt));
    }

    throw this.providerError(503);
  }

  private buildPayload(body: RecipeRequestBody, strictJson: boolean): unknown {
    const strictInstruction = strictJson
      ? "\n\nREINTENTO OBLIGATORIO: devuelve un unico objeto JSON completo, parseable con JSON.parse, sin Markdown, sin comentarios, sin texto fuera del JSON, sin comas finales y con todas las llaves y arrays cerrados. No expliques nada."
      : "";

    return {
      systemInstruction: { parts: [{ text: this.promptBuilder.getSystemPrompt() }] },
      contents: [{ role: "user", parts: [{ text: `${this.promptBuilder.buildUserPrompt(body)}${strictInstruction}` }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: strictJson ? 0.15 : 0.35,
        maxOutputTokens: 8192,
      },
    };
  }

  private async requestProvider(url: string, payload: unknown): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 52000);

    try {
      return await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });
    } catch (error) {
      if (this.isAbortError(error)) {
        throw new HttpError(
          "Gemini 2.5 Flash esta tardando demasiado. Espera unos segundos e intentalo de nuevo.",
          503,
          "AI provider timeout",
        );
      }
      throw new HttpError(
        "No se pudo contactar con Gemini 2.5 Flash. Intentalo de nuevo.",
        503,
        error instanceof Error ? error.message : "Unknown AI error",
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private isRetryableStatus(status: number): boolean {
    return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
  }

  private providerError(status: number): HttpError {
    if (status === 429) {
      return new HttpError(
        "Demasiadas solicitudes a Gemini 2.5 Flash. Espera un momento e intentalo de nuevo.",
        429,
        "Provider status 429",
      );
    }
    if (this.isRetryableStatus(status)) {
      return new HttpError(
        "Gemini 2.5 Flash esta saturado temporalmente. Espera unos segundos e intentalo de nuevo.",
        503,
        `Provider status ${status}`,
      );
    }
    return new HttpError("Error del proveedor de IA. Intentalo de nuevo.", 502, `Provider status ${status}`);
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
    return error instanceof HttpError && error.details === "AI provider timeout";
  }

  private isModelJsonError(error: unknown): boolean {
    return error instanceof HttpError && error.status === 422;
  }

  private isAbortError(error: unknown): boolean {
    return !!error && typeof error === "object" && "name" in error && error.name === "AbortError";
  }

  private extractContent(data: unknown): string {
    const parts = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
      ?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return "";
    const texts: string[] = [];
    for (const part of parts) {
      if (typeof part.text === "string") texts.push(part.text);
    }
    return texts.join("");
  }
}

class SupabaseGateway {
  constructor(private readonly env: EnvReader) {}

  async createUserClient(authHeader: string) {
    return createClient(
      this.env.getSupabaseUrl(),
      this.env.getSupabaseAuthKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
  }

  async createAdminClient() {
    return createClient(this.env.getSupabaseUrl(), this.env.getServiceRoleKey());
  }
}

class AuthService {
  constructor(private readonly supabaseGateway: SupabaseGateway) {}

  async requireUser(req: Request): Promise<{ userId: string; userClient: SupabaseClient; adminClient: SupabaseClient }> {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) throw new HttpError("Unauthorized", 401, "Missing Authorization header");

    const userClient = await this.supabaseGateway.createUserClient(authHeader);
    const { data, error } = await userClient.auth.getUser();
    if (error || !data?.user) throw new HttpError("Unauthorized", 401, "Invalid Supabase session");

    const adminClient = await this.supabaseGateway.createAdminClient();
    return { userId: data.user.id, userClient, adminClient };
  }
}

class UsagePolicy {
  private readonly freeDailyRecipes = 4;

  private hasPremiumEntitlement(profile: {
    plan?: string | null;
    is_creator?: boolean | null;
    subscription_status?: string | null;
    premium_expires_at?: string | null;
  } | null | undefined): boolean {
    if (!profile) return false;
    if (profile.is_creator === true) return true;
    const expiresAt = profile.premium_expires_at ? new Date(profile.premium_expires_at).getTime() : null;
    const hasNotExpired = expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > Date.now());
    return profile.plan === "premium"
      && (profile.subscription_status === "active" || profile.subscription_status === "trialing")
      && hasNotExpired;
  }

  async assertCanGenerate(admin: SupabaseClient, userId: string, mode: RecipeMode): Promise<{ isPremium: boolean; today: string }> {
    const { data: profile } = await admin
      .from("profiles")
      .select("plan, is_creator, subscription_status, premium_expires_at")
      .eq("id", userId)
      .maybeSingle();

    const isPremium = this.hasPremiumEntitlement(profile);
    const today = new Date().toISOString().slice(0, 10);
    if (isPremium) return { isPremium, today };

    const { data: usageRow } = await admin
      .from("usage_limits")
      .select("recipes_generated_today, fridge_feature_used")
      .eq("user_id", userId)
      .eq("date", today)
      .maybeSingle();

    if ((usageRow?.recipes_generated_today ?? 0) >= this.freeDailyRecipes) {
      throw new HttpError("Has alcanzado el limite diario gratuito: puedes generar o importar hasta 4 recetas al dia. Hazte Premium para recetas ilimitadas.", 403);
    }

    if (mode === "fridge") {
      const { data: everUsed } = await admin
        .from("usage_limits")
        .select("id")
        .eq("user_id", userId)
        .eq("fridge_feature_used", true)
        .limit(1);
      if ((everUsed?.length ?? 0) > 0) throw new HttpError("El modo nevera completo es Premium.", 403);
    }

    return { isPremium, today };
  }

  async increment(admin: SupabaseClient, userId: string, today: string, mode: RecipeMode): Promise<void> {
    const { data: usageRow } = await admin
      .from("usage_limits")
      .select("recipes_generated_today, fridge_feature_used")
      .eq("user_id", userId)
      .eq("date", today)
      .maybeSingle();

    const next = (usageRow?.recipes_generated_today ?? 0) + 1;
    const fridgeUsed = (usageRow?.fridge_feature_used ?? false) || mode === "fridge";
    const { error } = await admin
      .from("usage_limits")
      .upsert(
        { user_id: userId, date: today, recipes_generated_today: next, fridge_feature_used: fridgeUsed },
        { onConflict: "user_id,date" },
      );
    if (error) console.error("generate-recipe: usage upsert failed", { message: error.message });
  }
}

class RecipeCache {
  constructor(
    private readonly keyBuilder: CacheKeyBuilder,
    private readonly validator: RecipeJsonValidator,
  ) {}

  async get(userClient: SupabaseClient, userId: string, body: RecipeRequestBody): Promise<{ recipe: JsonRecord | null; key: string }> {
    const key = await this.keyBuilder.hash(body);
    if (body.noCache === true) return { recipe: null, key };

    const { data, error } = await userClient
      .from("recipe_cache")
      .select("data")
      .eq("user_id", userId)
      .eq("prompt_hash", key)
      .maybeSingle();
    if (error) {
      console.error("generate-recipe: cache read failed", { message: error.message });
      return { recipe: null, key };
    }
    if (!data?.data) return { recipe: null, key };

    try {
      return { recipe: this.validator.validate(data.data), key };
    } catch (error) {
      console.error("generate-recipe: ignoring invalid cached recipe", {
        details: error instanceof HttpError ? error.details : "unknown",
      });
      return { recipe: null, key };
    }
  }

  async set(userClient: SupabaseClient, userId: string, key: string, recipe: JsonRecord, body: RecipeRequestBody): Promise<void> {
    if (body.noCache === true) return;
    const { error } = await userClient
      .from("recipe_cache")
      .upsert(
        { user_id: userId, prompt_hash: key, title: recipe.title, data: recipe, created_by: userId },
        { onConflict: "user_id,prompt_hash" },
      );
    if (error) console.error("generate-recipe: cache upsert failed", { message: error.message });
  }
}

class GenerateRecipeHandler {
  private readonly env = new EnvReader();
  private readonly reader = new RequestReader();
  private readonly requestValidator = new RecipeRequestValidator();
  private readonly recipeValidator = new RecipeJsonValidator();
  private readonly supabaseGateway = new SupabaseGateway(this.env);
  private readonly authService = new AuthService(this.supabaseGateway);
  private readonly usagePolicy = new UsagePolicy();
  private readonly cache = new RecipeCache(new CacheKeyBuilder(), this.recipeValidator);
  private readonly provider = new GeminiProvider(
    this.env,
    new PromptBuilder(),
    new JsonExtractor(),
    this.recipeValidator,
  );

  async handle(req: Request): Promise<Response> {
    const headers = corsHeadersFor(req);
    if (req.method === "OPTIONS") return new Response("ok", { headers });

    try {
      console.info("generate-recipe: start", { method: req.method });
      const body = this.requestValidator.validate(await this.reader.read(req));
      console.info("generate-recipe: body", {
        mode: body.mode,
        servings: body.servings,
        toolsCount: body.availableTools?.length ?? 0,
        restrictionsCount: body.dietaryRestrictions?.length ?? 0,
        fridgeCount: body.availableIngredients?.length ?? 0,
      });

      const { userId, userClient, adminClient } = await this.authService.requireUser(req);
      const limited = await rateLimitResponse(adminClient, userId, "edge:generate-recipe", headers);
      if (limited) return limited;
      const [access, cached] = await Promise.all([
        this.usagePolicy.assertCanGenerate(adminClient, userId, body.mode ?? "classic"),
        this.cache.get(userClient, userId, body),
      ]);
      if (cached.recipe) return JsonResponse.ok({ recipe: cached.recipe, cached: true }, headers);

      const recipe = await this.provider.generate(body);
      const postGenerationTasks: Promise<void>[] = [this.cache.set(userClient, userId, cached.key, recipe, body)];
      if (!access.isPremium) postGenerationTasks.push(
        this.usagePolicy.increment(adminClient, userId, access.today, body.mode ?? "classic"),
      );
      await Promise.all(postGenerationTasks);

      return JsonResponse.ok({ recipe, cached: false }, headers);
    } catch (error) {
      if (error instanceof RequestBodyError) {
        return JsonResponse.error(error.message, error.status, error.details, headers);
      }
      if (error instanceof HttpError) {
        if (error.status === 204) return new Response("ok", { headers });
        return JsonResponse.error(error.message, error.status, error.details, headers);
      }
      console.error("generate-recipe: unhandled error", error);
      return JsonResponse.error("Error interno del servidor", 500, error instanceof Error ? error.message : "Unknown error", headers);
    }
  }
}

const handler = new GenerateRecipeHandler();

Deno.serve((req) => handler.handle(req));
