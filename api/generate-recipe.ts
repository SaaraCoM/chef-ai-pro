import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "./supabaseEnv.js";

type RecipeMode = "classic" | "fridge";

interface RecipeRequestBody {
  mainIngredient?: string;
  desiredDish?: string;
  servings?: number;
  availableTools?: string[];
  dietaryRestrictions?: string[];
  availableIngredients?: string[];
  mode?: RecipeMode;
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

class RecipePromptBuilder {
  private readonly systemPrompt = "Genera recetas reales, claras y cocinables. Respeta raciones, utensilios y restricciones. Devuelve solo JSON valido segun el esquema. Usa pasos breves, cantidades numericas con unidades claras y timerSeconds solo cuando haya espera, coccion o reposo.";

  private readonly schemaHint = `JSON:
{
  "title": "",
  "summary": { "whatItIs": "", "difficulty": "", "estimatedTimeMinutes": 0 },
  "assumptions": [],
  "kcal": 0,
  "servings": 0,
  "ingredients": [ { "name": "", "quantity": 0, "unit": "", "substitutions": [] } ],
  "tools": [ { "name": "", "alternative": "" } ],
  "steps": [ { "text": "", "timeMinutes": 0, "visualCue": "", "timerSeconds": 0, "stepIngredients": [] } ],
  "keyPoints": { "criticalTechniques": [], "commonMistakes": [], "howToKnowItIsDone": [] },
  "variations": []
}
Maximo: 10 ingredientes, 8 pasos, 3 puntos por lista y 3 variaciones.`;

  getSystemPrompt(): string {
    return this.systemPrompt;
  }

  buildUserPrompt(req: RecipeRequestBody): string {
    const mode = req.mode === "fridge" ? "fridge" : "classic";
    const fridgeLine = mode === "fridge"
      ? `Nevera: usar preferentemente ${this.joinValues(req.availableIngredients) || "(ninguno)"}.`
      : "";

    return `Ingrediente=${this.text(req.mainIngredient) || "(libre)"}
Plato=${this.text(req.desiredDish) || "(libre)"}
Raciones=${this.servings(req.servings)}
Utensilios=${this.joinValues(req.availableTools) || "(no especificado)"}
Restricciones=${this.joinValues(req.dietaryRestrictions) || "(ninguna)"}
${fridgeLine}

${this.schemaHint}`;
  }

  private text(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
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
      .select("plan, is_creator")
      .eq("id", userId)
      .maybeSingle();

    const isPremium = profile?.is_creator === true || profile?.plan === "premium";
    const today = new Date().toISOString().slice(0, 10);
    if (isPremium) return { isPremium, today };

    const { data: usageRow } = await admin
      .from("usage_limits")
      .select("recipes_generated_today, fridge_feature_used")
      .eq("user_id", userId)
      .eq("date", today)
      .maybeSingle();

    if ((usageRow?.recipes_generated_today ?? 0) >= 5) {
      throw new Error("Has alcanzado el limite diario gratuito. Hazte Premium para recetas ilimitadas.");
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
  constructor(private readonly promptBuilder: RecipePromptBuilder) {}

  async generate(req: RecipeRequestBody): Promise<unknown> {
    const apiKey = this.getApiKey();
    if (!apiKey) throw new Error("Falta GEMINI_API_KEY en Vercel.");

    return this.generateWithModel(req, apiKey, "gemini-2.5-flash");
  }

  private getApiKey(): string {
    return process.env.GEMINI_API_KEY
      || process.env.GOOGLE_API_KEY
      || process.env.GOOGLE_GENERATIVE_AI_API_KEY
      || "";
  }

  private async generateWithModel(req: RecipeRequestBody, apiKey: string, model: string): Promise<unknown> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 22000);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: this.promptBuilder.getSystemPrompt() }] },
          contents: [{ role: "user", parts: [{ text: this.promptBuilder.buildUserPrompt(req) }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.35, maxOutputTokens: 4096 },
        }),
      });

      if (response.status === 429) throw new Error("Demasiadas solicitudes, espera un momento.");
      if (!response.ok) {
        const details = await response.text().catch(() => "");
        console.error("Gemini provider error", {
          model,
          status: response.status,
          details: details.slice(0, 1000),
        });
        throw new Error(`Provider status ${response.status}`);
      }

      const data = await response.json();
      const content = this.extractContent(data);
      return this.parseRecipeJson(content);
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

  private extractJson(text: string): string {
    const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");
    return start !== -1 && end !== -1 ? clean.slice(start, end + 1) : clean;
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

class GenerateRecipeHandler {
  private readonly reader = new RecipeRequestReader();
  private readonly guard = new SupabaseRecipeGuard();
  private readonly provider = new GeminiRecipeProvider(new RecipePromptBuilder());

  async handle(req: any, res: any): Promise<void> {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Metodo no permitido" });
      return;
    }

    try {
      this.assertConfigured();
      const body = this.reader.read(req);
      this.validateRequest(body);

      const mode = body.mode === "fridge" ? "fridge" : "classic";
      const user = await this.guard.getUser(this.guard.getAuthHeader(req));
      const access = await this.guard.assertCanGenerate(user.id, mode);
      const recipe = await this.provider.generate(body);
      if (!access.isPremium) await this.guard.incrementUsage(user.id, access.today, mode);

      res.status(200).json({ recipe, cached: false });
    } catch (error) {
      const status = this.statusFor(error);
      res.status(status).json({ error: error instanceof Error ? error.message : "Error interno del servidor" });
    }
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

  private statusFor(error: unknown): number {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("unauthorized")) return 401;
    if (message.includes("limite diario")) return 429;
    if (message.includes("demasiadas solicitudes")) return 429;
    if (message.includes("json invalido")) return 502;
    if (message.includes("proveedor de ia")) return 502;
    if (message.includes("premium")) return 403;
    if (message.includes("indica al menos")) return 400;
    return 500;
  }
}

const handler = new GenerateRecipeHandler();

export default async function generateRecipe(req: any, res: any) {
  await handler.handle(req, res);
}
