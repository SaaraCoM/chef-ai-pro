import { guardCors } from "../server/cors.js";
import { createGateway, gateway, generateText } from "ai";
import { createClient } from "@supabase/supabase-js";
import { AiGatewayEnvironment } from "../server/aiGatewayEnv.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "../server/supabaseEnv.js";
import { assertUserRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizePositiveInteger, sanitizeText, sanitizeTextArray } from "../server/inputSanitizer.js";
import { hasPremiumEntitlement } from "../server/entitlements.js";

type BatchCookingMode = "generate" | "consolidate";

interface BatchCookingRequestBody {
  mode?: BatchCookingMode;
  servings?: number;
  meals?: number;
  restrictions?: string[];
  tools?: string[];
  preferences?: string;
  existingRecipes?: string[];
}

class BatchCookingRequestReader {
  read(req: any): BatchCookingRequestBody {
    const body = this.raw(req);
    return {
      mode: body.mode === "consolidate" ? "consolidate" : "generate",
      servings: sanitizePositiveInteger(body.servings, 2, 1, 20),
      meals: sanitizePositiveInteger(body.meals, 8, 1, 30),
      restrictions: sanitizeTextArray(body.restrictions, 20, 80),
      tools: sanitizeTextArray(body.tools, 20, 80),
      preferences: sanitizeText(body.preferences, 500),
      existingRecipes: sanitizeTextArray(body.existingRecipes, 40, 300),
    };
  }

  private raw(req: any): BatchCookingRequestBody {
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

class SupabasePremiumGuard {
  getAnonKey(): string {
    return getSupabasePublicKey();
  }

  getAuthHeader(req: any): string {
    const header = req.headers.authorization || req.headers.Authorization || "";
    return typeof header === "string" ? header : "";
  }

  async getUserId(authHeader: string): Promise<string> {
    if (!authHeader) throw new Error("Unauthorized");

    const client = createClient(
      getSupabaseUrl(),
      this.getAnonKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) throw new Error("Unauthorized");
    return data.user.id;
  }

  async assertPremium(userId: string): Promise<void> {
    const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
    const { data: profile } = await admin
      .from("profiles")
      .select("plan, is_creator, subscription_status, premium_expires_at")
      .eq("id", userId)
      .maybeSingle();

    if (!hasPremiumEntitlement(profile)) {
      throw new Error("Batch cooking es una funcion Premium.");
    }
  }
}

class BatchCookingPromptBuilder {
  private readonly systemPrompt = "Eres un experto en batch cooking. Disenas planes semanales de cocina por lotes optimizando tiempo, compartiendo ingredientes entre recetas y ordenando las cocciones de mayor a menor temperatura/duracion. Devuelves SOLO JSON valido UTF-8.";

  private readonly schema = `Responde solo con JSON:
{
  "title": "",
  "summary": "",
  "totalTimeMinutes": 0,
  "servingsTotal": 0,
  "recipes": [
    { "title": "", "servings": 0, "mainIngredients": [""], "cookMinutes": 0, "notes": "" }
  ],
  "shoppingList": [ { "name": "", "quantity": 0, "unit": "" } ],
  "cookingOrder": [
    { "step": 1, "action": "", "timeMinutes": 0, "parallelWith": [""] }
  ],
  "storageTips": [""]
}`;

  getSystemPrompt(): string {
    return this.systemPrompt;
  }

  buildUserPrompt(req: BatchCookingRequestBody): string {
    const mode = req.mode === "consolidate" ? "consolidate" : "generate";
    const servings = this.numberInRange(req.servings, 2, 1, 20);
    const meals = this.numberInRange(req.meals, 8, 1, 30);
    const restrictions = this.joinValues(req.restrictions) || "(ninguna)";
    const tools = this.joinValues(req.tools) || "(estandar)";
    const preferences = typeof req.preferences === "string" && req.preferences.trim() ? req.preferences.trim() : "(equilibrado)";
    const existingRecipes = Array.isArray(req.existingRecipes) ? req.existingRecipes : [];

    if (mode === "consolidate") {
      const recipeLines = existingRecipes.map((recipe, index) => `${index + 1}. ${recipe}`).join("\n");
      return `MODO CONSOLIDAR: tengo este conjunto de recetas planificadas para la semana:
${recipeLines}
Crea un plan de batch cooking que unifique la lista de la compra y ordene las cocciones para hacerlas todas en una sola jornada. Restricciones: ${restrictions}. Utensilios: ${tools}.
${this.schema}`;
    }

    return `MODO GENERAR: disena un plan de batch cooking para ${meals} comidas, ${servings} raciones por comida. Restricciones: ${restrictions}. Utensilios: ${tools}. Preferencias: ${preferences}. Maximiza ingredientes compartidos.
${this.schema}`;
  }

  private numberInRange(value: unknown, fallback: number, min: number, max: number): number {
    const parsed = Number(value ?? fallback);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  }

  private joinValues(value: unknown): string {
    if (!Array.isArray(value)) return "";
    const items: string[] = [];
    for (const item of value) {
      if (typeof item === "string" && item.trim()) items.push(item.trim());
    }
    return items.join(", ");
  }
}

class BatchCookingJsonParser {
  parse(content: string): unknown {
    const json = this.extractJson(content);
    try {
      return JSON.parse(json);
    } catch (error) {
      try {
        return JSON.parse(this.repairCommonJsonIssues(json));
      } catch {
        console.error("Bad batch cooking JSON from provider", {
          error: error instanceof Error ? error.message : error,
          preview: json.slice(0, 1200),
        });
        throw new Error("La IA devolvio un JSON invalido. Intentalo de nuevo con una peticion mas concreta.");
      }
    }
  }

  private extractJson(text: string): string {
    const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");
    return start !== -1 && end !== -1 ? clean.slice(start, end + 1) : clean;
  }

  private repairCommonJsonIssues(json: string): string {
    return json
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\u201C\u201D]/g, "\"")
      .replace(/[\u2018\u2019]/g, "'");
  }
}

class BatchCookingPlanNormalizer {
  normalize(value: unknown): Record<string, unknown> {
    const row = this.record(value);
    const recipes = this.array(row.recipes).map((item) => this.recipe(item)).filter((item) => item.title);
    const shoppingList = this.array(row.shoppingList).map((item) => this.shoppingItem(item)).filter((item) => item.name);
    const cookingOrder = this.array(row.cookingOrder).map((item, index) => this.step(item, index)).filter((item) => item.action);

    return {
      title: this.string(row.title) || "Plan de batch cooking",
      summary: this.string(row.summary),
      totalTimeMinutes: this.number(row.totalTimeMinutes, cookingOrder.reduce((sum, item) => sum + item.timeMinutes, 0)),
      servingsTotal: this.number(row.servingsTotal, recipes.reduce((sum, item) => sum + item.servings, 0)),
      recipes,
      shoppingList,
      cookingOrder,
      storageTips: this.stringArray(row.storageTips),
    };
  }

  private recipe(value: unknown) {
    const row = this.record(value);
    return {
      title: this.string(row.title),
      servings: this.number(row.servings, 1),
      mainIngredients: this.stringArray(row.mainIngredients),
      cookMinutes: this.number(row.cookMinutes, 0),
      notes: this.string(row.notes),
    };
  }

  private shoppingItem(value: unknown) {
    const row = this.record(value);
    return {
      name: this.string(row.name),
      quantity: this.number(row.quantity, 0),
      unit: this.string(row.unit),
    };
  }

  private step(value: unknown, index: number) {
    const row = this.record(value);
    return {
      step: this.number(row.step, index + 1),
      action: this.string(row.action),
      timeMinutes: this.number(row.timeMinutes, 0),
      parallelWith: this.stringArray(row.parallelWith),
    };
  }

  private record(value: unknown): Record<string, unknown> {
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  }

  private array(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
  }

  private string(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
  }

  private number(value: unknown, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  }

  private stringArray(value: unknown): string[] {
    if (typeof value === "string") return value.trim() ? [value.trim()] : [];
    return this.array(value).map((item) => this.string(item)).filter(Boolean);
  }
}

class AiGatewayBatchCookingProvider {
  private readonly gatewayEnv = new AiGatewayEnvironment();

  constructor(
    private readonly promptBuilder: BatchCookingPromptBuilder,
    private readonly parser: BatchCookingJsonParser,
  ) {}

  async generate(req: BatchCookingRequestBody): Promise<unknown> {
    this.gatewayEnv.ensureAliases();
    this.gatewayEnv.assertConfigured();
    this.gatewayEnv.warnIfLocalGatewayEnvIsMissing();
    const { text } = await generateText({
      model: this.getLanguageModel(),
      system: this.promptBuilder.getSystemPrompt(),
      prompt: this.promptBuilder.buildUserPrompt(req),
      temperature: 0.25,
      maxOutputTokens: 3072,
      maxRetries: 0,
      timeout: 22000,
    });

    return this.parser.parse(text);
  }

  private getModel(): string {
    return process.env.AI_GATEWAY_BATCH_MODEL
      || process.env.AI_GATEWAY_TEXT_MODEL
      || process.env.AI_GATEWAY_MODEL
      || "xai/grok-4.1-fast-non-reasoning";
  }

  private getLanguageModel() {
    const model = this.getModel();
    const apiKey = this.gatewayEnv.getApiKey();
    if (apiKey) return createGateway({ apiKey }).languageModel(model);
    return gateway.languageModel(model);
  }
}

class GeminiBatchCookingProvider {
  constructor(
    private readonly promptBuilder: BatchCookingPromptBuilder,
    private readonly parser: BatchCookingJsonParser,
  ) {}

  async generate(req: BatchCookingRequestBody): Promise<unknown> {
    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) throw new Error("Falta GEMINI_API_KEY en Vercel.");

    const model = process.env.GEMINI_BATCH_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: this.promptBuilder.getSystemPrompt() }] },
          contents: [{ role: "user", parts: [{ text: this.promptBuilder.buildUserPrompt(req) }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.35, maxOutputTokens: 3072 },
        }),
      });

      if (!response.ok) {
        const details = await response.text().catch(() => "");
        console.error("Gemini batch cooking error", response.status, details);
        throw this.providerError(response.status);
      }

      const data = await response.json();
      return this.parser.parse(this.extractContent(data));
    } finally {
      clearTimeout(timeout);
    }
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

  private providerError(status: number): Error {
    if (status === 429) return new Error("Demasiadas solicitudes a Gemini. Usando fallback de Vercel AI.");
    if (status === 500 || status === 502 || status === 503 || status === 504) {
      return new Error("Gemini esta saturado temporalmente. Usando fallback de Vercel AI.");
    }
    return new Error("Error del proveedor Gemini.");
  }
}

class GenerateBatchCookingHandler {
  private readonly reader = new BatchCookingRequestReader();
  private readonly guard = new SupabasePremiumGuard();
  private readonly promptBuilder = new BatchCookingPromptBuilder();
  private readonly parser = new BatchCookingJsonParser();
  private readonly normalizer = new BatchCookingPlanNormalizer();
  private readonly provider = new AiGatewayBatchCookingProvider(this.promptBuilder, this.parser);
  private readonly geminiFallback = new GeminiBatchCookingProvider(this.promptBuilder, this.parser);

  async handle(req: any, res: any): Promise<void> {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Metodo no permitido" });
      return;
    }

    try {
      this.assertConfigured();
      const body = this.reader.read(req);
      const userId = await this.guard.getUserId(this.guard.getAuthHeader(req));
      await assertUserRateLimit(userId, "api:generate-batch-cooking");
      await this.guard.assertPremium(userId);
      const plan = this.normalizer.normalize(await this.generatePlan(body));
      res.status(200).json({ plan });
    } catch (error) {
      res.status(this.statusFor(error)).json({
        error: error instanceof Error ? error.message : "Error interno del servidor",
      });
    }
  }

  private async generatePlan(body: BatchCookingRequestBody): Promise<unknown> {
    try {
      return await this.provider.generate(body);
    } catch (error) {
      if (!this.shouldUseGeminiFallback(error)) throw error;
      console.error("AI Gateway batch cooking provider failed; using Gemini fallback", {
        error: error instanceof Error ? error.message : error,
      });
      return this.geminiFallback.generate(body);
    }
  }

  private shouldUseGeminiFallback(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return this.isProviderRateLimitMessage(message)
      || message.includes("ai gateway")
      || message.includes("gateway")
      || message.includes("demasiadas solicitudes")
      || message.includes("saturado")
      || message.includes("provider")
      || message.includes("proveedor")
      || message.includes("json invalido");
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

  private assertConfigured(): void {
    if (!getSupabaseUrl() || !getSupabaseServiceRoleKey() || !this.guard.getAnonKey()) {
      throw new Error("Faltan variables de Supabase en Vercel.");
    }
  }

  private statusFor(error: unknown): number {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) return rateLimitStatus;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("unauthorized")) return 401;
    if (message.includes("premium")) return 403;
    if (this.isProviderRateLimitMessage(message)) return 429;
    if (message.includes("json invalido")) return 502;
    return 500;
  }
}

const handler = new GenerateBatchCookingHandler();

export default async function generateBatchCooking(req: any, res: any) {
  if (!guardCors(req, res)) return;
  await handler.handle(req, res);
}
