import { guardCors } from "../server/cors.js";
import { createGateway, gateway, generateText } from "ai";
import { createClient } from "@supabase/supabase-js";
import { AiGatewayEnvironment } from "../server/aiGatewayEnv.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "../server/supabaseEnv.js";
import { assertUserRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizeHttpUrl, sanitizeText } from "../server/inputSanitizer.js";
import { hasPremiumEntitlement } from "../server/entitlements.js";
import { getLanguagePromptName, normalizeAppLanguage, type AppLanguage } from "../src/models/language.js";
import { InstagramImportError, MetaOEmbedInstagramProvider, parseInstagramReelUrl } from "../server/instagramReel.js";
import analyzeFridge from "../server/api/analyze-fridge.js";
import importInstagramReel from "../server/api/import-instagram-reel.js";
import { resolveConsolidatedApiOperation } from "../server/api/hobbyRouter.js";

const FREE_DAILY_RECIPE_ACTION_LIMIT = 4;

const SYSTEM_PROMPT = "Convierte recetas externas en JSON valido para NotCooked. No inventes datos si faltan: usa valores razonables y marca cantidades ambiguas con quantity=0 y unit=\"\". Actua tambien como chef docente de nivel cero para estudiantes que viven solos y como agente nutricional prudente: estima calorias, macros, fibra, azucar y sodio a partir de ingredientes, cantidades, raciones y metodo de coccion. Devuelve solo JSON.";

const SCHEMA = `{
  "title": "",
  "description": "",
  "ingredients": [{ "name": "", "quantity": 0, "unit": "", "substitutions": [], "budgetSubstitutions": [] }],
  "steps": [{ "text": "", "timeMinutes": 0, "visualCue": "", "timerSeconds": 0, "stepIngredients": [], "beginnerTip": "", "commonMistake": "", "visualReference": "" }],
  "servings": 2,
  "prep_time": 0,
  "cook_time": 0,
  "total_time": 0,
  "difficulty": "Facil",
  "kcal": 0,
  "nutritionAnalysis": {
    "perServing": { "kcal": 0, "proteinGrams": 0, "carbsGrams": 0, "fatGrams": 0, "fiberGrams": 0, "sugarGrams": 0, "sodiumMilligrams": 0 },
    "total": { "kcal": 0, "proteinGrams": 0, "carbsGrams": 0, "fatGrams": 0, "fiberGrams": 0, "sugarGrams": 0, "sodiumMilligrams": 0 },
    "healthScore": 0,
    "macroBalance": "",
    "highlights": [],
    "cautions": [],
    "stepInsights": [{ "title": "", "instruction": "" }],
    "disclaimer": "Valores estimados por IA; pueden variar segun marcas, cantidades exactas y metodos de coccion."
  },
  "budget": { "estimatedTotalEuros": 0, "estimatedPerServingEuros": 0, "confidence": "", "savingTips": [] },
  "studentShopping": { "buyOnlyIfMissing": [], "pantryBasics": [], "cheapSwaps": [] },
  "beginnerGuide": { "level": "Nivel cero", "techniques": [], "safetyWarnings": [], "weeklyCheapMenuIdeas": [] },
  "tags": [],
  "source_url": "",
  "image_url": ""
}`;

const PAGE_HEADERS = {
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "es-ES,es;q=0.9,en;q=0.6",
  "User-Agent": "Mozilla/5.0 (compatible; NotCookedBot/1.0; +https://notcooked.vercel.app)",
};

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#38;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
}

function readString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map((item) => readString(item)).filter(Boolean).join(", ");
  if (value && typeof value === "object" && "text" in value) return readString((value as { text?: unknown }).text);
  if (value && typeof value === "object" && "name" in value) return readString((value as { name?: unknown }).name);
  return "";
}

function readNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function readStringArray(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  return asArray(value).map((item) => readString(item)).filter(Boolean);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function nutritionValues(value: unknown, fallbackKcal: number) {
  const source = asRecord(value);
  return {
    kcal: readNumber(source.kcal, fallbackKcal),
    proteinGrams: readNumber(source.proteinGrams, 0),
    carbsGrams: readNumber(source.carbsGrams, 0),
    fatGrams: readNumber(source.fatGrams, 0),
    fiberGrams: readNumber(source.fiberGrams, 0),
    sugarGrams: readNumber(source.sugarGrams, 0),
    sodiumMilligrams: readNumber(source.sodiumMilligrams, 0),
  };
}

function nutritionStepInsights(value: unknown) {
  return asArray(value)
    .map((item, index) => {
      const row = asRecord(item);
      return {
        title: readString(row.title) || `Paso ${index + 1}`,
        instruction: readString(row.instruction),
      };
    })
    .filter((item) => item.instruction)
    .slice(0, 3);
}

function nutritionAnalysis(value: unknown, kcal: unknown, servings: number) {
  const source = asRecord(value);
  const perServing = nutritionValues(source.perServing, readNumber(kcal, 0));
  const total = nutritionValues(source.total, perServing.kcal * servings);
  return {
    perServing,
    total,
    healthScore: Math.min(100, readNumber(source.healthScore, 0)),
    macroBalance: readString(source.macroBalance),
    highlights: readStringArray(source.highlights).slice(0, 3),
    cautions: readStringArray(source.cautions).slice(0, 3),
    stepInsights: nutritionStepInsights(source.stepInsights),
    disclaimer: readString(source.disclaimer) || "Valores estimados por IA; pueden variar segun marcas, cantidades exactas y metodos de coccion.",
  };
}

function normalizeIngredient(value: unknown) {
  if (typeof value === "string") {
    return { name: value.trim(), quantity: 0, unit: "", substitutions: [], budgetSubstitutions: [] };
  }

  const row = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return {
    name: readString(row.name) || readString(row.text),
    quantity: readNumber(row.quantity, 0),
    unit: readString(row.unit),
    substitutions: readStringArray(row.substitutions),
    budgetSubstitutions: readStringArray(row.budgetSubstitutions),
  };
}

function normalizeStep(value: unknown) {
  if (typeof value === "string") {
    return { text: value.trim(), timeMinutes: 0, visualCue: "", timerSeconds: 0, stepIngredients: [], beginnerTip: "", commonMistake: "", visualReference: "" };
  }

  const row = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return {
    text: readString(row.text) || readString(row.instruction) || readString(row.action),
    timeMinutes: readNumber(row.timeMinutes, readNumber(row.minutes, 0)),
    visualCue: readString(row.visualCue),
    timerSeconds: readNumber(row.timerSeconds, 0),
    stepIngredients: readStringArray(row.stepIngredients),
    beginnerTip: readString(row.beginnerTip),
    commonMistake: readString(row.commonMistake),
    visualReference: readString(row.visualReference),
  };
}

function budget(value: unknown) {
  const source = asRecord(value);
  return {
    estimatedTotalEuros: readNumber(source.estimatedTotalEuros, 0),
    estimatedPerServingEuros: readNumber(source.estimatedPerServingEuros, 0),
    confidence: readString(source.confidence) || "Estimacion orientativa",
    savingTips: readStringArray(source.savingTips).slice(0, 4),
  };
}

function studentShopping(value: unknown) {
  const source = asRecord(value);
  return {
    buyOnlyIfMissing: readStringArray(source.buyOnlyIfMissing).slice(0, 8),
    pantryBasics: readStringArray(source.pantryBasics).slice(0, 8),
    cheapSwaps: readStringArray(source.cheapSwaps).slice(0, 4),
  };
}

function beginnerGuide(value: unknown) {
  const source = asRecord(value);
  return {
    level: readString(source.level) || "Nivel cero",
    techniques: readStringArray(source.techniques).slice(0, 5),
    safetyWarnings: readStringArray(source.safetyWarnings).slice(0, 5),
    weeklyCheapMenuIdeas: readStringArray(source.weeklyCheapMenuIdeas).slice(0, 5),
  };
}

function slugHint(sourceUrl: string): string {
  try {
    const url = new URL(sourceUrl);
    return decodeURIComponent(url.pathname)
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[-_/]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return sourceUrl;
  }
}

function jsonLdBlocks(html: string): string[] {
  const blocks: string[] = [];
  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    const content = decodeHtmlEntities(match[1] ?? "").trim();
    if (content) blocks.push(content);
  }

  return blocks;
}

function findRecipeNode(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const type = candidate["@type"];
  const types = Array.isArray(type) ? type.map((item) => String(item).toLowerCase()) : [String(type ?? "").toLowerCase()];
  if (types.some((item) => item === "recipe" || item.endsWith("/recipe") || item.endsWith("#recipe"))) return candidate;

  for (const key of ["@graph", "mainEntity", "mainEntityOfPage", "itemListElement"]) {
    for (const item of asArray(candidate[key])) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
  }

  return null;
}

function parseJsonLdRecipe(html: string, sourceUrl: string): Record<string, unknown> | null {
  for (const block of jsonLdBlocks(html)) {
    try {
      const recipe = findRecipeNode(JSON.parse(block));
      if (!recipe) continue;

      const ingredients = asArray(recipe.recipeIngredient).map((item) => ({
        name: readString(item),
        quantity: 0,
        unit: "",
        substitutions: [],
        budgetSubstitutions: [],
      })).filter((ingredient) => ingredient.name);

      const steps = asArray(recipe.recipeInstructions).map((item) => ({
        text: readString(item),
        timeMinutes: 0,
        visualCue: "",
        timerSeconds: 0,
        stepIngredients: [],
        beginnerTip: "",
        commonMistake: "",
        visualReference: "",
      })).filter((step) => step.text);

      const imageValue = Array.isArray(recipe.image) ? recipe.image[0] : recipe.image;
      const imageUrl = typeof imageValue === "string" ? imageValue : readString(imageValue);

      return {
        title: readString(recipe.name) || slugHint(sourceUrl) || "Receta importada",
        description: readString(recipe.description),
        ingredients,
        steps,
        servings: Number.parseInt(readString(recipe.recipeYield), 10) || 2,
        prep_time: 0,
        cook_time: 0,
        total_time: 0,
        difficulty: "Facil",
        tags: asArray(recipe.keywords).map((item) => readString(item)).filter(Boolean),
        source_url: sourceUrl,
        image_url: imageUrl,
      };
    } catch (error) {
      console.error("json-ld parse failed", error);
    }
  }

  return null;
}

function extractMetaContent(html: string): string {
  const values: string[] = [];
  const metaRegex = /<meta\s+[^>]*(?:property|name)=["'](?:og:title|og:description|description|twitter:title|twitter:description|title)["'][^>]*content=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = metaRegex.exec(html)) !== null) {
    const content = decodeHtmlEntities(match[1] ?? "").trim();
    if (content) values.push(content);
  }

  return values.join("\n").slice(0, 3000);
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18000);
}

function compactText(value: string): string {
  return decodeHtmlEntities(value)
    .replace(/\\n/g, "\n")
    .replace(/\\u0026/g, "&")
    .replace(/\\"/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractSocialVideoText(html: string): string {
  const values = new Set<string>();
  const meta = extractMetaContent(html);
  if (meta) values.add(meta);

  const patterns = [
    /"desc"\s*:\s*"([^"]{20,4000})"/gi,
    /"description"\s*:\s*"([^"]{20,4000})"/gi,
    /"caption"\s*:\s*"([^"]{20,4000})"/gi,
    /"text"\s*:\s*"([^"]{20,4000})"/gi,
    /"video_description"\s*:\s*"([^"]{20,4000})"/gi,
    /"accessibility_caption"\s*:\s*"([^"]{20,4000})"/gi,
    /"share_title"\s*:\s*"([^"]{20,4000})"/gi,
  ];

  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(html)) !== null) {
      const text = compactText(match[1] ?? "");
      if (text && !text.includes("__typename")) values.add(text);
    }
  }

  return Array.from(values).filter((part) => part.length >= 12).join("\n\n").slice(0, 22000);
}

export function youtubeIdFromUrl(sourceUrl: string): string {
  try {
    const url = new URL(sourceUrl);
    const host = url.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (host.endsWith("youtube.com")) {
      if (url.pathname.startsWith("/shorts/")) return url.pathname.split("/").filter(Boolean)[1] ?? "";
      if (url.pathname.startsWith("/embed/")) return url.pathname.split("/").filter(Boolean)[1] ?? "";
      return url.searchParams.get("v") ?? "";
    }
  } catch {
    return "";
  }
  return "";
}

export function isLikelyVideoUrl(sourceUrl: string): boolean {
  try {
    const host = new URL(sourceUrl).hostname.replace(/^www\./, "").toLowerCase();
    return host === "youtu.be"
      || host.endsWith("youtube.com")
      || host.endsWith("tiktok.com")
      || host.endsWith("instagram.com")
      || host.endsWith("facebook.com")
      || host === "fb.watch"
      || host.endsWith("fb.watch")
      || host.endsWith("vimeo.com");
  } catch {
    return false;
  }
}

function isInstagramUrl(sourceUrl: string): boolean {
  try {
    const host = new URL(sourceUrl).hostname.replace(/^www\./, "").toLowerCase();
    return host === "instagram.com";
  } catch {
    return false;
  }
}

function parseCaptionXml(xml: string): string {
  const lines: string[] = [];
  const regex = /<text\b[^>]*>([\s\S]*?)<\/text>/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(xml)) !== null) {
    const line = decodeHtmlEntities((match[1] ?? "").replace(/\s+/g, " ")).trim();
    if (line) lines.push(line);
  }

  return lines.join("\n").slice(0, 22000);
}

async function fetchText(url: string): Promise<{ ok: boolean; status: number; text: string }> {
  const response = await fetch(url, { headers: PAGE_HEADERS });
  return { ok: response.ok, status: response.status, text: response.ok ? await response.text() : "" };
}

async function transcriptFromYouTube(sourceUrl: string): Promise<string> {
  const videoId = youtubeIdFromUrl(sourceUrl);
  if (!videoId) return "";

  const watch = await fetchText(`https://www.youtube.com/watch?v=${videoId}`);
  if (watch.ok) {
    const match = watch.text.match(/"captionTracks":(\[[\s\S]*?\])\s*,\s*"audioTracks"/);
    if (match?.[1]) {
      try {
        const tracks = JSON.parse(match[1].replace(/\\u0026/g, "&")) as Array<Record<string, unknown>>;
        const track = tracks.find((item) => String(item.languageCode ?? "").toLowerCase().startsWith("es"))
          ?? tracks.find((item) => String(item.languageCode ?? "").toLowerCase().startsWith("en"))
          ?? tracks[0];
        const baseUrl = typeof track?.baseUrl === "string" ? decodeHtmlEntities(track.baseUrl) : "";
        if (baseUrl) {
          const captions = await fetchText(baseUrl);
          if (captions.ok) return parseCaptionXml(captions.text);
        }
      } catch (error) {
        console.error("youtube captions parse failed", error);
      }
    }
  }

  const list = await fetchText(`https://video.google.com/timedtext?type=list&v=${videoId}`);
  if (!list.ok || !list.text) return "";

  const tracks = Array.from(list.text.matchAll(/<track\b[^>]*lang_code="([^"]+)"[^>]*(?:name="([^"]*)")?[^>]*>/gi));
  const chosen = tracks.find((track) => track[1]?.toLowerCase().startsWith("es")) ?? tracks[0];
  const lang = chosen?.[1];
  const name = chosen?.[2] ? `&name=${encodeURIComponent(decodeHtmlEntities(chosen[2]))}` : "";
  if (!lang) return "";

  const captions = await fetchText(`https://video.google.com/timedtext?v=${videoId}&lang=${encodeURIComponent(lang)}${name}`);
  return captions.ok ? parseCaptionXml(captions.text) : "";
}

async function textFromVideo(sourceUrl: string): Promise<string> {
  if (youtubeIdFromUrl(sourceUrl)) {
    const transcript = await transcriptFromYouTube(sourceUrl);
    if (transcript) return transcript;
  }
  const page = await fetchText(sourceUrl);
  return page.ok ? extractSocialVideoText(page.text) : "";
}

function buildSourceTextFromHtml(html: string): string {
  return [extractMetaContent(html), stripHtml(html)]
    .filter((part) => part.trim().length > 0)
    .join("\n\n")
    .slice(0, 22000);
}

function extractJson(text: string): string {
  const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  return start >= 0 && end >= 0 ? clean.slice(start, end + 1) : clean;
}

function repairCommonJsonIssues(json: string): string {
  return json
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/[\u201C\u201D]/g, "\"")
    .replace(/[\u2018\u2019]/g, "'");
}

function parseModelJson(content: string): Record<string, unknown> {
  const json = extractJson(content);
  try {
    return JSON.parse(json);
  } catch (error) {
    try {
      return JSON.parse(repairCommonJsonIssues(json));
    } catch {
      console.error("bad import recipe json", {
        error: error instanceof Error ? error.message : error,
        preview: json.slice(0, 1200),
      });
      throw new Error("La IA devolvio un JSON invalido. Intentalo de nuevo con una URL o texto mas claro.");
    }
  }
}

function toRecipe(parsed: Record<string, unknown>) {
  const total = Number(parsed.total_time ?? parsed.prep_time ?? parsed.cook_time ?? 0) || 0;
  const ingredients = asArray(parsed.ingredients).map(normalizeIngredient).filter((ingredient) => ingredient.name);
  const steps = asArray(parsed.steps).map(normalizeStep).filter((step) => step.text);
  const servings = Number(parsed.servings ?? 2) || 2;
  const kcal = readNumber(parsed.kcal, readNumber(asRecord(asRecord(parsed.nutritionAnalysis).perServing).kcal, 0));

  return {
    title: String(parsed.title || "Receta importada"),
    description: String(parsed.description || ""),
    source: "imported",
    sourceUrl: String(parsed.source_url || ""),
    importedAt: new Date().toISOString(),
    imageUrl: parsed.image_url ? String(parsed.image_url) : undefined,
    tags: Array.isArray(parsed.tags) ? parsed.tags.filter((item) => typeof item === "string") : [],
    summary: {
      whatItIs: String(parsed.description || ""),
      difficulty: String(parsed.difficulty || "Facil"),
      estimatedTimeMinutes: total,
    },
    assumptions: [],
    kcal,
    servings,
    baseServings: servings,
    ingredients,
    tools: [],
    steps,
    keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
    nutritionAnalysis: nutritionAnalysis(parsed.nutritionAnalysis, kcal, servings),
    budget: budget(parsed.budget),
    studentShopping: studentShopping(parsed.studentShopping),
    beginnerGuide: beginnerGuide(parsed.beginnerGuide),
    variations: [],
  };
}

function getImportModel(): string {
  return process.env.AI_GATEWAY_IMPORT_MODEL
    || process.env.AI_GATEWAY_TEXT_MODEL
    || process.env.AI_GATEWAY_MODEL
    || "xai/grok-4.1-fast-non-reasoning";
}

function buildImportPrompt(sourceUrl: string, sourceText: string, language: AppLanguage): string {
  return `Idioma obligatorio de toda la receta traducida: ${getLanguagePromptName(language)}.
URL original: ${sourceUrl || "(sin URL)"}
Texto de receta:
${sourceText.slice(0, 18000)}

Devuelve solo JSON con este esquema:
${SCHEMA}

Reglas nutricionales:
- nutritionAnalysis es obligatorio tambien para recetas importadas por URL, texto o foto.
- Calcula por racion y total usando servings.
- kcal debe coincidir con nutritionAnalysis.perServing.kcal.
- Si faltan cantidades exactas, estima de forma prudente y deja una nota en highlights, cautions o disclaimer.
- No des consejo medico ni afirmes precision clinica.
Reglas para estudiantes principiantes:
- Cada paso debe incluir beginnerTip, commonMistake y visualReference cuando uses IA.
- budget debe estimar coste total y por racion.
- studentShopping debe indicar que comprar solo si falta, basicos de despensa y cambios baratos.
- beginnerGuide debe incluir tecnicas basicas, avisos de seguridad y 3-5 ideas de menu semanal barato.`;
}

function parseImageDataUrl(value: unknown): { mimeType: string; data: string } | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^data:(image\/(?:png|jpe?g|webp));base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const data = match[2].replace(/\s/g, "");
  if (!data || data.length > 12_000_000) return null;
  return { mimeType: match[1].toLowerCase(), data };
}

export function parsePdfDataUrl(value: unknown): { mimeType: "application/pdf"; data: string } | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^data:application\/pdf;base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const data = match[1].replace(/\s/g, "");
  if (!data || data.length > 4_200_000) return null;
  const bytes = Buffer.from(data, "base64");
  if (bytes.length > 3 * 1024 * 1024 || bytes.subarray(0, 5).toString("ascii") !== "%PDF-") return null;
  return { mimeType: "application/pdf", data };
}

async function parseWithAiGateway(sourceUrl: string, sourceText: string, language: AppLanguage) {
  const gatewayEnv = new AiGatewayEnvironment();
  gatewayEnv.ensureAliases();
  gatewayEnv.assertConfigured();
  gatewayEnv.warnIfLocalGatewayEnvIsMissing();
  const model = getImportModel();
  const apiKey = gatewayEnv.getApiKey();
  const languageModel = apiKey
    ? createGateway({ apiKey }).languageModel(model)
    : gateway.languageModel(model);
  const { text } = await generateText({
    model: languageModel,
    system: SYSTEM_PROMPT,
    prompt: buildImportPrompt(sourceUrl, sourceText, language),
    temperature: 0.2,
    maxOutputTokens: 6144,
    maxRetries: 0,
    timeout: 24000,
  });

  const parsed = parseModelJson(text);
  if (sourceUrl && !parsed.source_url) parsed.source_url = sourceUrl;

  const recipe = toRecipe(parsed);
  if (recipe.ingredients.length === 0 || recipe.steps.length === 0) {
    throw new Error("La URL se ha podido leer, pero no contiene ingredientes y pasos suficientes para exportar una receta.");
  }

  return recipe;
}

function geminiProviderError(status: number): Error {
  if (status === 429) return new Error("Demasiadas solicitudes a Gemini. Usando fallback de Vercel AI.");
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return new Error("Gemini esta saturado temporalmente. Usando fallback de Vercel AI.");
  }
  return new Error("Error del proveedor Gemini.");
}

async function parseWithGemini(
  sourceUrl: string,
  sourceText: string,
  language: AppLanguage,
  media?: { mimeType: string; data: string } | null,
  youtubeVideoUrl?: string,
) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY no esta configurada en Vercel.");
  }

  const mediaInstruction = media?.mimeType === "application/pdf"
    ? "Documento PDF de una receta. Extrae la primera receta completa, incluidos titulo, ingredientes, pasos, raciones y tiempos. No inventes cantidades que no aparezcan."
    : "Foto de una receta. Extrae titulo, ingredientes, pasos, raciones y tiempos visibles. Si algo no se ve, marca cantidades ambiguas con quantity=0 y unit=\"\".";
  const prompt = media
    ? buildImportPrompt(sourceUrl, sourceText || mediaInstruction, language)
    : buildImportPrompt(sourceUrl, sourceText, language);
  const parts: Array<Record<string, unknown>> = [];
  if (media) {
    parts.push({ inline_data: { mime_type: media.mimeType, data: media.data } });
  }
  if (youtubeVideoUrl) {
    parts.push({ file_data: { file_uri: youtubeVideoUrl } });
  }
  parts.push({ text: prompt });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), youtubeVideoUrl ? 45_000 : 22_000);
  let response: Response;

  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 6144 },
      }),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Gemini ha tardado demasiado. Usando fallback de Vercel AI.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw geminiProviderError(response.status);
  }

  const data = await response.json();
  const content = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
  const parsed = parseModelJson(content);
  if (sourceUrl && !parsed.source_url) parsed.source_url = sourceUrl;

  const recipe = toRecipe(parsed);
  if (recipe.ingredients.length === 0 || recipe.steps.length === 0) {
    throw new Error("La URL se ha podido leer, pero no contiene ingredientes y pasos suficientes para exportar una receta.");
  }

  return recipe;
}

function shouldUseAiGatewayFallback(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return isProviderRateLimitMessage(message)
    || message.includes("json invalido")
    || message.includes("provider")
    || message.includes("proveedor")
    || message.includes("gemini")
    || message.includes("demasiadas solicitudes")
    || message.includes("saturado")
    || message.includes("rate")
    || message.includes("503")
    || message.includes("502")
    || message.includes("500");
}

function shouldUseGeminiFallback(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return isProviderRateLimitMessage(message)
    || message.includes("json invalido")
    || message.includes("provider")
    || message.includes("proveedor")
    || message.includes("ai gateway")
    || message.includes("gateway")
    || message.includes("demasiadas solicitudes")
    || message.includes("saturado")
    || message.includes("rate")
    || message.includes("503")
    || message.includes("502")
    || message.includes("500")
    || message.includes("timeout")
    || message.includes("tardado demasiado");
}

function isProviderRateLimitMessage(message: string): boolean {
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

async function parseWithProviderFallback(
  sourceUrl: string,
  sourceText: string,
  language: AppLanguage,
  media?: { mimeType: string; data: string } | null,
  youtubeVideoUrl?: string,
) {
  if (!media && !youtubeVideoUrl) {
    try {
      return await parseWithAiGateway(sourceUrl, sourceText, language);
    } catch (error) {
      if (!shouldUseGeminiFallback(error)) throw error;
      console.error("AI Gateway import provider failed; using Gemini fallback", {
        error: error instanceof Error ? error.message : error,
      });
      return parseWithGemini(sourceUrl, sourceText, language, media);
    }
  }

  try {
    return await parseWithGemini(sourceUrl, sourceText, language, media, youtubeVideoUrl);
  } catch (error) {
    if (!shouldUseAiGatewayFallback(error)) throw error;
    if ((media || youtubeVideoUrl) && !sourceText.trim()) throw error;
    console.error("Gemini import provider failed; using AI Gateway fallback", {
      error: error instanceof Error ? error.message : error,
    });
    return parseWithAiGateway(sourceUrl, sourceText, language);
  }
}

async function requireUser(req: any): Promise<string> {
  const authHeader = req.headers.authorization || req.headers.Authorization || "";
  if (!authHeader || !getSupabaseUrl() || !getSupabasePublicKey()) throw new Error("Unauthorized");

  const client = createClient(
    getSupabaseUrl(),
    getSupabasePublicKey(),
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error("Unauthorized");
  return data.user.id;
}

async function assertCanUseDailyRecipeAction(userId: string): Promise<{ isPremium: boolean; today: string }> {
  const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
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
    .select("recipes_generated_today")
    .eq("user_id", userId)
    .eq("date", today)
    .maybeSingle();

  if ((usageRow?.recipes_generated_today ?? 0) >= FREE_DAILY_RECIPE_ACTION_LIMIT) {
    throw new Error("Has alcanzado el limite diario gratuito: puedes generar o importar hasta 4 recetas al dia. Hazte Premium para recetas ilimitadas.");
  }

  return { isPremium, today };
}

async function incrementDailyRecipeAction(userId: string, today: string): Promise<void> {
  const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
  const { data: usageRow } = await admin
    .from("usage_limits")
    .select("recipes_generated_today, fridge_feature_used")
    .eq("user_id", userId)
    .eq("date", today)
    .maybeSingle();

  await admin
    .from("usage_limits")
    .upsert(
      {
        user_id: userId,
        date: today,
        recipes_generated_today: (usageRow?.recipes_generated_today ?? 0) + 1,
        fridge_feature_used: usageRow?.fridge_feature_used ?? false,
      },
      { onConflict: "user_id,date" },
    );
}

function readBody(req: any): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body);
      if (typeof parsed === "string") {
        const nested = JSON.parse(parsed);
        return nested && typeof nested === "object" && !Array.isArray(nested) ? nested : {};
      }
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
}

export default async function handler(req: any, res: any) {
  const operation = resolveConsolidatedApiOperation(req.query?.operation);
  if (operation === "analyze-fridge") return analyzeFridge(req, res);
  if (operation === "instagram-reel") return importInstagramReel(req, res);

  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    if (!getSupabaseServiceRoleKey()) {
      res.status(500).json({ error: "Faltan variables de entorno de Supabase." });
      return;
    }
    const userId = await requireUser(req);
    await assertUserRateLimit(userId, "api:import-recipe");
    const quota = await assertCanUseDailyRecipeAction(userId);

    const body = readBody(req);
    const rawUrl = typeof body.url === "string" ? body.url : "";
    const sourceUrl = sanitizeHttpUrl(rawUrl);
    let sourceText = sanitizeText(body.text, 22000);
    const image = parseImageDataUrl(body.imageDataUrl);
    const document = parsePdfDataUrl(body.documentDataUrl);
    const media = document ?? image;
    const language = normalizeAppLanguage(body.language);
    const youtubeVideoUrl = youtubeIdFromUrl(sourceUrl) ? sourceUrl : "";

    if (rawUrl && !sourceUrl) {
      res.status(400).json({ error: "URL no permitida. Usa una URL publica http/https valida." });
      return;
    }
    if (body.documentDataUrl && !document) {
      res.status(400).json({ error: "El PDF no es valido o supera el limite de 3 MB." });
      return;
    }

    if (sourceUrl) {
      if (isInstagramUrl(sourceUrl)) {
        const reference = parseInstagramReelUrl(sourceUrl);
        const metadata = await new MetaOEmbedInstagramProvider().read(reference);
        if (!metadata.title.trim()) {
          res.status(422).json({ error: "El Reel es publico, pero no expone un caption con contenido suficiente para crear la receta." });
          return;
        }
        sourceText = `${sourceText}\n\nCaption publico del Reel:\n${metadata.title}\nAutor: ${metadata.author}`.trim();
      } else if (isLikelyVideoUrl(sourceUrl)) {
        const videoText = await textFromVideo(sourceUrl);
        if (!videoText && !youtubeVideoUrl) {
          res.status(400).json({
            error: "No se ha podido leer el video. En Instagram, Facebook o TikTok hace falta que la publicacion exponga una descripcion o caption publico con la receta.",
          });
          return;
        }
        if (videoText) {
          sourceText = `${sourceText}\n\nTexto publico extraido del video:\n${videoText}`.trim();
        }
      } else {
        const page = await fetchText(sourceUrl);
        if (page.ok) {
          const structured = parseJsonLdRecipe(page.text, sourceUrl);
          if (structured && Array.isArray(structured.ingredients) && structured.ingredients.length > 0) {
            sourceText = `${sourceText}\n\nReceta estructurada detectada en JSON-LD:\n${JSON.stringify(structured)}`.trim();
          } else {
            sourceText = `${sourceText}\n\n${buildSourceTextFromHtml(page.text)}`.trim();
          }
        }
      }
    }

    if (!sourceText && !media && !youtubeVideoUrl) {
      res.status(400).json({ error: `No se ha podido leer contenido suficiente de la URL: ${slugHint(sourceUrl) || sourceUrl}` });
      return;
    }

    const recipe = await parseWithProviderFallback(sourceUrl, sourceText, language, media, youtubeVideoUrl);
    if (!quota.isPremium) {
      await incrementDailyRecipeAction(userId, quota.today);
    }
    res.status(200).json({ recipe });
  } catch (error) {
    if (error instanceof InstagramImportError) {
      res.status(error.httpStatus).json({ error: error.message, code: error.code });
      return;
    }
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) {
      res.status(rateLimitStatus).json({ error: error instanceof Error ? error.message : "Demasiadas peticiones." });
      return;
    }
    if (error instanceof Error && error.message.toLowerCase().includes("unauthorized")) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (error instanceof Error && error.message.toLowerCase().includes("limite diario")) {
      res.status(429).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: error instanceof Error ? error.message : "Fallo al importar receta" });
  }
}
