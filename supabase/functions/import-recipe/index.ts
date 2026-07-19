import { corsHeadersFor } from "../_shared/cors.ts";
import { rateLimitResponse } from "../_shared/rateLimit.ts";
import { sanitizeHttpUrl, sanitizeText } from "../_shared/inputSanitizer.ts";
import { RequestBodyError, readJsonObjectBody } from "../_shared/requestBody.ts";

const FREE_DAILY_RECIPE_ACTION_LIMIT = 4;

type SupabaseQuery = {
  select(columns: string): SupabaseQuery;
  eq(column: string, value: unknown): SupabaseQuery;
  maybeSingle(): Promise<{ data: unknown; error?: { message?: string } | null }>;
  upsert(values: Record<string, unknown>, options?: Record<string, unknown>): Promise<{ error?: { message?: string } | null }>;
};

type SupabaseAdminClient = {
  from(table: string): SupabaseQuery;
};

function getSupabaseAuthKey(): string {
  return Deno.env.get("SUPABASE_ANON_KEY")
    ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
    ?? "";
}

const SYSTEM_PROMPT = `Convierte recetas externas en JSON valido para NotCooked. No inventes datos si faltan: usa valores razonables y marca cantidades ambiguas con quantity=0 y unit="". Actua tambien como chef docente de nivel cero para estudiantes que viven solos y como agente nutricional prudente: estima calorias, macros, fibra, azucar y sodio a partir de ingredientes, cantidades, raciones y metodo de coccion. Devuelve solo JSON.`;

type AppLanguage = "en" | "es" | "de" | "it" | "fr" | "pt";
const LANGUAGE_NAMES: Record<AppLanguage, string> = {
  en: "English", es: "Spanish", de: "German", it: "Italian", fr: "French", pt: "Portuguese",
};

function normalizeLanguage(value: unknown): AppLanguage {
  return value === "es" || value === "de" || value === "it" || value === "fr" || value === "pt" ? value : "en";
}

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

function extractJsonLd(html: string): string {
  const blocks: string[] = [];
  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    const content = decodeHtmlEntities(match[1] ?? "").trim();
    if (!content) continue;
    if (content.toLowerCase().includes("recipe")) {
      blocks.push(content);
    }
  }

  return blocks.join("\n\n").slice(0, 12000);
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
    highlights: asArray(source.highlights).map((item) => readString(item)).filter(Boolean).slice(0, 3),
    cautions: asArray(source.cautions).map((item) => readString(item)).filter(Boolean).slice(0, 3),
    stepInsights: nutritionStepInsights(source.stepInsights),
    disclaimer: readString(source.disclaimer) || "Valores estimados por IA; pueden variar segun marcas, cantidades exactas y metodos de coccion.",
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
    const nested = candidate[key];
    for (const item of asArray(nested)) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
  }

  return null;
}

function parseJsonLdRecipe(html: string, sourceUrl: string): Record<string, unknown> | null {
  for (const block of jsonLdBlocks(html)) {
    try {
      const parsed = JSON.parse(block);
      const recipe = findRecipeNode(parsed);
      if (!recipe) continue;

      const instructions = asArray(recipe.recipeInstructions).map((item) => {
        if (typeof item === "string") return { text: item, timeMinutes: 0, visualCue: "", timerSeconds: 0, stepIngredients: [], beginnerTip: "", commonMistake: "", visualReference: "" };
        const text = readString(item);
        return { text, timeMinutes: 0, visualCue: "", timerSeconds: 0, stepIngredients: [], beginnerTip: "", commonMistake: "", visualReference: "" };
      }).filter((step) => step.text);

      const ingredients = asArray(recipe.recipeIngredient).map((item) => ({
        name: readString(item),
        quantity: 0,
        unit: "",
        substitutions: [],
        budgetSubstitutions: [],
      })).filter((ingredient) => ingredient.name);

      const imageValue = Array.isArray(recipe.image) ? recipe.image[0] : recipe.image;
      const imageUrl = typeof imageValue === "string" ? imageValue : readString(imageValue);

      return {
        title: readString(recipe.name) || slugHint(sourceUrl) || "Receta importada",
        description: readString(recipe.description),
        ingredients,
        steps: instructions,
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

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return decodeHtmlEntities((match?.[1] ?? "").replace(/\s+/g, " ")).trim();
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
  const title = extractTitle(html);
  if (title) values.add(title);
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
      if (text && !text.includes("__typename") && !text.includes("http")) values.add(text);
    }
  }

  return Array.from(values)
    .filter((part) => part.length >= 12)
    .join("\n\n")
    .slice(0, 22000);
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

function buildSourceTextFromHtml(html: string): string {
  return [extractJsonLd(html), extractMetaContent(html), stripHtml(html)]
    .filter((part) => part.trim().length > 0)
    .join("\n\n")
    .slice(0, 22000);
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

async function fetchTextWithTimeout(url: string, timeoutMs: number, headers?: HeadersInit): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    return { ok: response.ok, status: response.status, text: response.ok ? await response.text() : "" };
  } finally {
    clearTimeout(timeout);
  }
}

const PAGE_HEADERS = {
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "es-ES,es;q=0.9,en;q=0.6",
  "User-Agent": "Mozilla/5.0 (compatible; NotCookedBot/1.0; +https://notcooked.vercel.app)",
};

function youtubeIdFromUrl(sourceUrl: string): string {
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

function isLikelyVideoUrl(sourceUrl: string): boolean {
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

function pickCaptionTrack(tracks: Array<Record<string, unknown>>): Record<string, unknown> | null {
  const preferred = tracks.find((track) => String(track.languageCode ?? "").toLowerCase().startsWith("es"))
    ?? tracks.find((track) => String(track.languageCode ?? "").toLowerCase().startsWith("en"))
    ?? tracks[0];
  return preferred ?? null;
}

async function transcriptFromYouTube(sourceUrl: string): Promise<string> {
  const videoId = youtubeIdFromUrl(sourceUrl);
  if (!videoId) return "";

  const watch = await fetchTextWithTimeout(`https://www.youtube.com/watch?v=${videoId}`, 12000, PAGE_HEADERS);

  if (watch.ok) {
    const match = watch.text.match(/"captionTracks":(\[[\s\S]*?\])\s*,\s*"audioTracks"/);
    if (match?.[1]) {
      try {
        const tracks = JSON.parse(match[1].replace(/\\u0026/g, "&")) as Array<Record<string, unknown>>;
        const track = pickCaptionTrack(tracks);
        const baseUrl = typeof track?.baseUrl === "string" ? decodeHtmlEntities(track.baseUrl) : "";
        if (baseUrl) {
          const captions = await fetchTextWithTimeout(baseUrl, 12000);
          if (captions.ok) return parseCaptionXml(captions.text);
        }
      } catch (error) {
        console.error("youtube captions parse failed", error);
      }
    }
  }

  const list = await fetchTextWithTimeout(`https://video.google.com/timedtext?type=list&v=${videoId}`, 12000);
  if (!list.ok || !list.text) return "";

  const tracks = Array.from(list.text.matchAll(/<track\b[^>]*lang_code="([^"]+)"[^>]*(?:name="([^"]*)")?[^>]*>/gi));
  const chosen = tracks.find((track) => track[1]?.toLowerCase().startsWith("es")) ?? tracks[0];
  const lang = chosen?.[1];
  const name = chosen?.[2] ? `&name=${encodeURIComponent(decodeHtmlEntities(chosen[2]))}` : "";
  if (!lang) return "";

  const captions = await fetchTextWithTimeout(`https://video.google.com/timedtext?v=${videoId}&lang=${encodeURIComponent(lang)}${name}`, 12000);
  return captions.ok ? parseCaptionXml(captions.text) : "";
}

async function textFromSocialVideoPage(sourceUrl: string): Promise<string> {
  const page = await fetchTextWithTimeout(sourceUrl, 12000, PAGE_HEADERS);
  if (!page.ok || !page.text) return "";
  return extractSocialVideoText(page.text);
}

async function transcriptFromVideo(sourceUrl: string): Promise<string> {
  if (youtubeIdFromUrl(sourceUrl)) {
    return await transcriptFromYouTube(sourceUrl) || await textFromSocialVideoPage(sourceUrl);
  }
  return textFromSocialVideoPage(sourceUrl);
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
      throw new Error("model_json_invalid");
    }
  }
}

function toRecipe(parsed: Record<string, unknown>) {
  const total = Number(parsed.total_time ?? parsed.prep_time ?? parsed.cook_time ?? 0) || 0;
  const servings = Number(parsed.servings ?? 2) || 2;
  const kcal = readNumber(parsed.kcal, readNumber(asRecord(asRecord(parsed.nutritionAnalysis).perServing).kcal, 0));
  const ingredients = asArray(parsed.ingredients).map((item) => {
    const row = asRecord(item);
    return {
      name: readString(row.name) || readString(row.text),
      quantity: readNumber(row.quantity, 0),
      unit: readString(row.unit),
      substitutions: readStringArray(row.substitutions),
      budgetSubstitutions: readStringArray(row.budgetSubstitutions),
    };
  }).filter((ingredient) => ingredient.name);
  const steps = asArray(parsed.steps).map((item) => {
    const row = asRecord(item);
    const text = readString(row.text) || readString(row.instruction) || readString(row.action);
    return {
      text,
      timeMinutes: readNumber(row.timeMinutes, readNumber(row.minutes, 0)),
      visualCue: readString(row.visualCue),
      timerSeconds: readNumber(row.timerSeconds, 0),
      stepIngredients: readStringArray(row.stepIngredients),
      beginnerTip: readString(row.beginnerTip),
      commonMistake: readString(row.commonMistake),
      visualReference: readString(row.visualReference),
    };
  }).filter((step) => step.text);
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

function parseImageDataUrl(value: unknown): { mimeType: string; data: string } | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^data:(image\/(?:png|jpe?g|webp));base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const data = match[2].replace(/\s/g, "");
  if (!data || data.length > 12_000_000) return null;
  return { mimeType: match[1].toLowerCase(), data };
}

async function assertCanUseDailyRecipeAction(admin: SupabaseAdminClient, userId: string): Promise<{ isPremium: boolean; today: string }> {
  const { data: profile } = await admin
    .from("profiles")
    .select("plan, is_creator, subscription_status, premium_expires_at")
    .eq("id", userId)
    .maybeSingle();

  const profileRow = profile as { is_creator?: boolean; plan?: string; subscription_status?: string; premium_expires_at?: string | null } | null;
  const expiresAt = profileRow?.premium_expires_at ? new Date(profileRow.premium_expires_at).getTime() : null;
  const hasNotExpired = expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > Date.now());
  const isPremium = profileRow?.is_creator === true
    || (
      profileRow?.plan === "premium"
      && (profileRow?.subscription_status === "active" || profileRow?.subscription_status === "trialing")
      && hasNotExpired
    );
  const today = new Date().toISOString().slice(0, 10);
  if (isPremium) return { isPremium, today };

  const { data: usageRow } = await admin
    .from("usage_limits")
    .select("recipes_generated_today")
    .eq("user_id", userId)
    .eq("date", today)
    .maybeSingle();

  const usage = usageRow as { recipes_generated_today?: number } | null;
  if ((usage?.recipes_generated_today ?? 0) >= FREE_DAILY_RECIPE_ACTION_LIMIT) {
    throw new Error("Has alcanzado el limite diario gratuito: puedes generar o importar hasta 4 recetas al dia. Hazte Premium para recetas ilimitadas.");
  }

  return { isPremium, today };
}

async function incrementDailyRecipeAction(admin: SupabaseAdminClient, userId: string, today: string): Promise<void> {
  const { data: usageRow } = await admin
    .from("usage_limits")
    .select("recipes_generated_today, fridge_feature_used")
    .eq("user_id", userId)
    .eq("date", today)
    .maybeSingle();

  const { error } = await admin
    .from("usage_limits")
    .upsert(
      {
        user_id: userId,
        date: today,
        recipes_generated_today: ((usageRow as { recipes_generated_today?: number } | null)?.recipes_generated_today ?? 0) + 1,
        fridge_feature_used: (usageRow as { fridge_feature_used?: boolean } | null)?.fridge_feature_used ?? false,
      },
      { onConflict: "user_id,date" },
    );
  if (error) console.error("import-recipe: usage upsert failed", { message: error.message });
}

Deno.serve(async (req) => {
  const headers = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      getSupabaseAuthKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: u, error: ue } = await sb.auth.getUser();
    if (ue || !u?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const limited = await rateLimitResponse(admin, u.user.id, "edge:import-recipe", headers);
    if (limited) return limited;
    const quota = await assertCanUseDailyRecipeAction(admin, u.user.id);

    const body = await readJsonObjectBody(req);
    const rawUrl = typeof body?.url === "string" ? body.url : "";
    const sourceUrl = sanitizeHttpUrl(rawUrl);
    let sourceText = sanitizeText(body?.text, 22000);
    const image = parseImageDataUrl(body?.imageDataUrl);
    const language = normalizeLanguage(body?.language);

    if (rawUrl && !sourceUrl) {
      return new Response(JSON.stringify({ error: "URL no permitida. Usa una URL publica http/https valida." }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    if (sourceUrl) {
      if (isInstagramUrl(sourceUrl)) {
        return new Response(JSON.stringify({
          error: "Usa el importador especifico de Reels de Instagram. Esa ruta valida el dominio y consulta unicamente el adaptador autorizado de Meta.",
        }), {
          status: 400,
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }
      try {
        if (isLikelyVideoUrl(sourceUrl)) {
          const transcript = await transcriptFromVideo(sourceUrl);
          if (!transcript) {
            return new Response(JSON.stringify({
              error: "No se ha podido leer el video. En YouTube hacen falta subtitulos publicos; en Instagram, Facebook o TikTok hace falta que la publicacion exponga una descripcion o caption con la receta.",
            }), {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            });
          }
          sourceText = `${sourceText}\n\nTexto publico extraido del video:\n${transcript}`.trim();
        } else {
          const response = await fetchTextWithTimeout(sourceUrl, 12000, PAGE_HEADERS);
          if (response.ok) {
            const html = response.text;
            const structuredRecipe = parseJsonLdRecipe(html, sourceUrl);
            if (structuredRecipe && Array.isArray(structuredRecipe.ingredients) && structuredRecipe.ingredients.length > 0) {
              sourceText = `${sourceText}\n\nReceta estructurada detectada en JSON-LD:\n${JSON.stringify(structuredRecipe)}`.trim();
            } else {
              sourceText = `${sourceText}\n\n${buildSourceTextFromHtml(html)}`.trim();
            }
          } else {
            console.error("import url status", response.status, sourceUrl);
          }
        }
      } catch (error) {
        console.error("import url failed", error);
      }
    }

    if (!sourceText && !image) {
      return new Response(JSON.stringify({
        error: `No se ha podido leer contenido suficiente de la URL: ${slugHint(sourceUrl) || sourceUrl}`,
      }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Gemini no configurado" }), {
        status: 500,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const prompt = `Idioma obligatorio de toda la receta traducida: ${LANGUAGE_NAMES[language]}.
URL original: ${sourceUrl || "(sin URL)"}
Texto de receta:
${sourceText.slice(0, 18000) || "Foto de una receta. Extrae título, ingredientes, pasos, raciones y tiempos visibles. Si algo no se ve, usa valores razonables y marca cantidades ambiguas con quantity=0 y unit=\"\"."}

Devuelve solo JSON con este esquema:
${SCHEMA}

Reglas nutricionales:
- nutritionAnalysis es obligatorio tambien para recetas importadas por URL, texto o foto.
- Calcula por racion y total usando servings.
- kcal debe coincidir con nutritionAnalysis.perServing.kcal.
- Si faltan cantidades exactas, estima de forma prudente y deja una nota en highlights, cautions o disclaimer.
- No des consejo medico ni afirmes precision clinica.
Reglas para estudiantes principiantes:
- Cada paso debe incluir beginnerTip, commonMistake y visualReference.
- budget debe estimar coste total y por racion.
- studentShopping debe indicar que comprar solo si falta, basicos de despensa y cambios baratos.
- beginnerGuide debe incluir tecnicas basicas, avisos de seguridad y 3-5 ideas de menu semanal barato.`;
    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (image) parts.push({ inline_data: { mime_type: image.mimeType, data: image.data } });

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 6144 },
      }),
    });

    if (!response.ok) {
      console.error("import recipe gemini error", response.status, await response.text());
      return new Response(JSON.stringify({ error: "Error del proveedor de IA" }), {
        status: 500,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
    let parsed: Record<string, unknown>;
    try {
      parsed = parseModelJson(content);
    } catch {
      return new Response(JSON.stringify({ error: "La IA devolvio un JSON invalido. Intentalo de nuevo con una URL o texto mas claro." }), {
        status: 502,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    if (sourceUrl && !parsed.source_url) parsed.source_url = sourceUrl;
    const hasIngredients = Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0;
    const hasSteps = Array.isArray(parsed.steps) && parsed.steps.length > 0;
    if (!hasIngredients || !hasSteps) {
      return new Response(JSON.stringify({
        error: "La URL se ha podido leer, pero no contiene ingredientes y pasos suficientes para exportar una receta.",
      }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const recipe = toRecipe(parsed);
    if (!quota.isPremium) {
      await incrementDailyRecipeAction(admin, u.user.id, quota.today);
    }

    return new Response(JSON.stringify({ recipe }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return new Response(JSON.stringify({ error: error.message, details: error.details }), {
        status: error.status,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    if (error instanceof Error && error.message.toLowerCase().includes("limite diario")) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 429,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    console.error("import-recipe error", error);
    return new Response(JSON.stringify({ error: "Fallo al importar receta" }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
});
