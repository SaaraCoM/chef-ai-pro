import { createGateway, gateway, generateText } from "ai";
import { createClient } from "@supabase/supabase-js";
import { guardCors } from "../cors.js";
import { AiGatewayEnvironment } from "../aiGatewayEnv.js";
import { assertUserRateLimit, statusForRateLimit } from "../rateLimit.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "../supabaseEnv.js";
import {
  InstagramImportError,
  MetaOEmbedInstagramProvider,
  parseInstagramReelUrl,
  type InstagramPublicMetadata,
  type InstagramReelReference,
} from "../instagramReel.js";
import { recipeSchema, type Recipe } from "../../src/models/recipe.js";
import { normalizeAppLanguage, type AppLanguage } from "../../src/models/language.js";
import type { ApiRequestLike, ApiResponseLike } from "./httpTypes.js";

interface StructuredReelRecipe {
  recipe: Recipe;
  inferredFields: string[];
  incompleteFields: string[];
  errors: string[];
}

function rawBody(req: ApiRequestLike): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      const value = JSON.parse(req.body);
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === "object" && !Array.isArray(req.body) ? req.body as Record<string, unknown> : {};
}

async function requireUser(req: ApiRequestLike): Promise<string> {
  const authorization = req.headers.authorization || req.headers.Authorization || "";
  if (!authorization || !getSupabaseUrl() || !getSupabasePublicKey()) {
    throw new InstagramImportError("unauthorized", "Unauthorized", 401);
  }
  const client = createClient(getSupabaseUrl(), getSupabasePublicKey(), {
    global: { headers: { Authorization: authorization } },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new InstagramImportError("unauthorized", "Unauthorized", 401);
  return data.user.id;
}

async function assertNotDuplicate(userId: string, reference: InstagramReelReference): Promise<void> {
  const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
  const { data, error } = await admin
    .from("recipes")
    .select("id")
    .eq("user_id", userId)
    .contains("data", { importMetadata: { canonicalUrl: reference.canonicalUrl } })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("Instagram duplicate check failed", { message: error.message, userId });
    throw new InstagramImportError("instagram_duplicate_check_failed", "No se pudo comprobar si el Reel ya estaba importado. Inténtalo de nuevo.", 503, true);
  }
  if (data?.id) {
    throw new InstagramImportError(
      "instagram_duplicate",
      "Ya has importado este Reel. Abre la receta existente antes de crear un duplicado.",
      409,
    );
  }
}

class InstagramRecipeStructurer {
  private readonly gatewayEnv = new AiGatewayEnvironment();

  async structure(metadata: InstagramPublicMetadata, reference: InstagramReelReference, language: AppLanguage): Promise<StructuredReelRecipe> {
    if (metadata.title.trim().length < 24) return this.manualDraft(metadata, reference);

    try {
      this.gatewayEnv.ensureAliases();
      this.gatewayEnv.assertConfigured();
      const apiKey = this.gatewayEnv.getApiKey();
      const modelName = process.env.AI_GATEWAY_TEXT_MODEL || process.env.AI_GATEWAY_MODEL || "xai/grok-4.1-fast-non-reasoning";
      const model = apiKey ? createGateway({ apiKey }).languageModel(modelName) : gateway.languageModel(modelName);
      const { text } = await generateText({
        model,
        system: "Estructura únicamente la información explícita de una receta. No inventes ingredientes, cantidades, tiempos ni pasos. Usa quantity=0 y unit vacía cuando falten. Devuelve solo JSON válido.",
        prompt: `Idioma=${language}\nURL=${reference.canonicalUrl}\nAutor=${metadata.author || "desconocido"}\nTexto público del Reel:\n${metadata.title.slice(0, 8_000)}\n\nJSON requerido={"title":"","description":"","servings":1,"ingredients":[{"name":"","quantity":0,"unit":""}],"steps":[{"text":"","timeMinutes":0}],"prepMinutes":0,"cookMinutes":0,"inferredFields":[],"incompleteFields":[]}`,
        temperature: 0.1,
        maxOutputTokens: 2_048,
        maxRetries: 0,
        timeout: 12_000,
      });
      return this.normalize(JSON.parse(this.extractJson(text)), metadata, reference);
    } catch (error) {
      console.error("Instagram recipe structuring unavailable", {
        error: error instanceof Error ? error.message : error,
        externalId: reference.externalId,
      });
      return this.manualDraft(metadata, reference, "La IA no pudo estructurar el texto público; revisa la receta manualmente.");
    }
  }

  private normalize(value: unknown, metadata: InstagramPublicMetadata, reference: InstagramReelReference): StructuredReelRecipe {
    const row = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
    const ingredients = Array.isArray(row.ingredients) ? row.ingredients : [];
    const steps = Array.isArray(row.steps) ? row.steps : [];
    const inferredFields = this.strings(row.inferredFields);
    const incompleteFields = this.strings(row.incompleteFields);
    if (ingredients.length === 0) incompleteFields.push("ingredients");
    if (steps.length === 0) incompleteFields.push("steps");

    const recipe = recipeSchema.parse({
      title: this.string(row.title) || "Receta de Instagram",
      description: this.string(row.description) || metadata.title,
      summary: {
        whatItIs: this.string(row.description) || metadata.title,
        difficulty: "Por revisar",
        estimatedTimeMinutes: this.number(row.prepMinutes) + this.number(row.cookMinutes),
      },
      servings: Math.max(1, Math.min(20, Math.round(this.number(row.servings) || 1))),
      ingredients,
      steps,
      keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
      source: "imported",
      sourceUrl: reference.canonicalUrl,
      importedAt: new Date().toISOString(),
    });
    return { recipe, inferredFields: [...new Set(inferredFields)], incompleteFields: [...new Set(incompleteFields)], errors: [] };
  }

  private manualDraft(metadata: InstagramPublicMetadata, reference: InstagramReelReference, error?: string): StructuredReelRecipe {
    const recipe = recipeSchema.parse({
      title: metadata.title.split(/[\n.!?]/)[0]?.slice(0, 120) || "Receta de Instagram",
      description: metadata.title,
      summary: { whatItIs: metadata.title, difficulty: "Por revisar", estimatedTimeMinutes: 0 },
      servings: 1,
      ingredients: [],
      steps: [],
      keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
      source: "imported",
      sourceUrl: reference.canonicalUrl,
      importedAt: new Date().toISOString(),
    });
    return {
      recipe,
      inferredFields: metadata.title ? ["title", "description"] : [],
      incompleteFields: ["ingredients", "quantities", "steps", "times", "servings"],
      errors: error ? [error] : [],
    };
  }

  private extractJson(value: string): string {
    const clean = value.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");
    return start >= 0 && end > start ? clean.slice(start, end + 1) : clean;
  }

  private string(value: unknown): string { return typeof value === "string" ? value.trim() : ""; }
  private number(value: unknown): number { const number = Number(value); return Number.isFinite(number) && number >= 0 ? number : 0; }
  private strings(value: unknown): string[] { return Array.isArray(value) ? value.map((item) => this.string(item)).filter(Boolean).slice(0, 40) : []; }
}

const provider = new MetaOEmbedInstagramProvider();
const structurer = new InstagramRecipeStructurer();

export default async function importInstagramReel(req: ApiRequestLike, res: ApiResponseLike) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: { code: "method_not_allowed", message: "Método no permitido", retryable: false } });
    return;
  }

  try {
    if (!getSupabaseServiceRoleKey()) throw new InstagramImportError("server_unconfigured", "Faltan variables de Supabase.", 500);
    const userId = await requireUser(req);
    await assertUserRateLimit(userId, "api:import-instagram-reel");
    const body = rawBody(req);
    const reference = parseInstagramReelUrl(body.url);
    await assertNotDuplicate(userId, reference);
    const publicMetadata = await provider.read(reference);
    const structured = await structurer.structure(publicMetadata, reference, normalizeAppLanguage(body.language));
    const incompleteFields = [...new Set(structured.incompleteFields)];
    const importedAt = new Date().toISOString();
    const importMetadata = {
      source: "instagram_reel" as const,
      originalUrl: reference.originalUrl,
      canonicalUrl: reference.canonicalUrl,
      externalId: reference.externalId,
      author: publicMetadata.author,
      authorUrl: publicMetadata.authorUrl,
      provider: publicMetadata.provider,
      status: incompleteFields.length > 0 ? "manual_review_required" as const : "ready" as const,
      inferredFields: structured.inferredFields,
      incompleteFields,
      errors: structured.errors,
      importedAt,
    };
    res.status(200).json({
      recipe: { ...structured.recipe, importMetadata, importedAt, sourceUrl: reference.canonicalUrl },
      importMetadata,
    });
  } catch (error) {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) {
      res.status(rateLimitStatus).json({ error: { code: "rate_limited", message: error instanceof Error ? error.message : "Demasiadas peticiones.", retryable: true } });
      return;
    }
    const known = error instanceof InstagramImportError
      ? error
      : new InstagramImportError("instagram_import_failed", "No se pudo importar el Reel.", 500, true);
    res.status(known.httpStatus).json({ error: { code: known.code, message: known.message, retryable: known.retryable } });
  }
}
