import { handleCors } from "./_cors.js";

const SYSTEM_PROMPT = "Convierte recetas externas en JSON valido para NotCooked. No inventes datos si faltan: usa valores razonables y marca cantidades ambiguas con quantity=0 y unit=\"\". Devuelve solo JSON.";

const SCHEMA = `{
  "title": "",
  "description": "",
  "ingredients": [{ "name": "", "quantity": 0, "unit": "", "substitutions": [] }],
  "steps": [{ "text": "", "timeMinutes": 0, "visualCue": "", "timerSeconds": 0, "stepIngredients": [] }],
  "servings": 2,
  "prep_time": 0,
  "cook_time": 0,
  "total_time": 0,
  "difficulty": "Facil",
  "tags": [],
  "source_url": "",
  "image_url": ""
}`;

const PAGE_HEADERS = {
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "es-ES,es;q=0.9,en;q=0.6",
  "User-Agent": "Mozilla/5.0 (compatible; NotCookedBot/1.0; +https://notcooked.asociacioniacus.es)",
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
      })).filter((ingredient) => ingredient.name);

      const steps = asArray(recipe.recipeInstructions).map((item) => ({
        text: readString(item),
        timeMinutes: 0,
        visualCue: "",
        timerSeconds: 0,
        stepIngredients: [],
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
    kcal: 0,
    servings: Number(parsed.servings ?? 2) || 2,
    baseServings: Number(parsed.servings ?? 2) || 2,
    ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [],
    tools: [],
    steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
    variations: [],
  };
}

const ALLOWED_IMPORT_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf"]);
const MAX_IMPORT_FILE_BYTES = 4_000_000;

interface ParsedFilePayload {
  mimeType: string;
  base64: string;
}

function parseFileDataUrl(raw: unknown): ParsedFilePayload | null {
  if (typeof raw !== "string" || !raw.startsWith("data:")) return null;
  const match = raw.match(/^data:([^;,]+);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1].trim().toLowerCase();
  if (!ALLOWED_IMPORT_MIMES.has(mimeType)) return null;
  const base64 = match[2].replace(/\s+/g, "");
  const estimatedBytes = Math.floor((base64.length * 3) / 4);
  if (estimatedBytes <= 0 || estimatedBytes > MAX_IMPORT_FILE_BYTES) return null;
  return { mimeType, base64 };
}

async function parseWithGemini(sourceUrl: string, sourceText: string, file?: ParsedFilePayload | null) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY no esta configurada en Vercel.");
  }

  const prompt = `URL original: ${sourceUrl || "(sin URL)"}
${file ? `Se adjunta un archivo (${file.mimeType}) con una receta. Extrae TODOS los ingredientes, cantidades, pasos y tiempos visibles.\n` : ""}Texto adicional:
${sourceText.slice(0, 18000)}

Devuelve solo JSON con este esquema:
${SCHEMA}`;

  const parts: Array<Record<string, unknown>> = [];
  if (file) {
    parts.push({ inlineData: { mimeType: file.mimeType, data: file.base64 } });
  }
  parts.push({ text: prompt });

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 4096 },
    }),
  });

  if (!response.ok) {
    throw new Error("Error del proveedor de IA.");
  }

  const data = await response.json();
  const content = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
  const parsed = parseModelJson(content);
  if (sourceUrl && !parsed.source_url) parsed.source_url = sourceUrl;

  if (!Array.isArray(parsed.ingredients) || parsed.ingredients.length === 0 || !Array.isArray(parsed.steps) || parsed.steps.length === 0) {
    throw new Error("La URL se ha podido leer, pero no contiene ingredientes y pasos suficientes para exportar una receta.");
  }

  return toRecipe(parsed);
}

export default async function handler(req: any, res: any) {
  if (handleCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    const sourceUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    let sourceText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    const filePayload = parseFileDataUrl(req.body?.fileDataUrl);

    if (req.body?.fileDataUrl && !filePayload) {
      res.status(415).json({ error: "Archivo no soportado o demasiado grande (max. 4 MB; PNG, JPEG, WebP o PDF)." });
      return;
    }

    if (sourceUrl) {
      if (isLikelyVideoUrl(sourceUrl)) {
        const videoText = await textFromVideo(sourceUrl);
        if (!videoText && !filePayload) {
          res.status(400).json({
            error: "No se ha podido leer el video. En YouTube hacen falta subtitulos publicos; en Instagram, Facebook o TikTok hace falta que la publicacion exponga una descripcion o caption con la receta.",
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
          if (structured && Array.isArray(structured.ingredients) && structured.ingredients.length > 0 && !filePayload) {
            res.status(200).json({ recipe: toRecipe(structured) });
            return;
          }
          sourceText = `${sourceText}\n\n${buildSourceTextFromHtml(page.text)}`.trim();
        }
      }
    }

    if (!sourceText && !filePayload) {
      res.status(400).json({ error: `No se ha podido leer contenido suficiente de la URL: ${slugHint(sourceUrl) || sourceUrl}` });
      return;
    }

    res.status(200).json({ recipe: await parseWithGemini(sourceUrl, sourceText, filePayload) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Fallo al importar receta" });
  }
}
