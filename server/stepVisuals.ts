import { z } from "zod";
import { generateRecipeImage } from "../lib/image-service.js";

const imageCommandSchema = z.object({
  query: z.string().trim().min(1).max(80).regex(/^[\p{L}\p{N}\s-]+$/u),
  type: z.enum(["pictogram", "photo"]),
}).strict();

export function parseImageCommand(command: string) {
  const match = command.match(/^\[API_IMAGE:\s*(\{[^\r\n]*\})\]$/u);
  if (!match || command.length > 200) throw new Error("INVALID_IMAGE_COMMAND");
  return imageCommandSchema.parse(JSON.parse(match[1]));
}

const stepRequestSchema = z.object({
  mode: z.enum(["pictograms", "photos"]),
  language: z.enum(["es", "en", "de", "fr", "it", "pt"]),
  stepText: z.string().trim().min(1).max(3000),
  ingredients: z.array(z.string().trim().max(180)).max(25),
});
export const visualRequestSchema = z.union([
  stepRequestSchema,
  z.object({ command: z.string().max(200) }).transform((input, ctx) => {
    try {
      const { query, type } = parseImageCommand(input.command);
      return { mode: type === "pictogram" ? "pictograms" as const : "photos" as const,
        language: "es" as const, stepText: query, ingredients: [query], query };
    } catch {
      ctx.addIssue({ code: "custom", message: "INVALID_IMAGE_COMMAND" });
      return z.NEVER;
    }
  }),
]);
export type VisualRequest = z.infer<typeof stepRequestSchema> & { query?: string };
export interface StepVisual {
  id: string; url: string; altText: string; type: "pictogram" | "photo"; orderIndex: number;
  attribution?: { author: string; sourceUrl: string; licenseUrl?: string };
}
export class VisualProviderError extends Error {
  constructor(public code: string, public status = 502, public retryAfter?: number) { super(code); }
}

// Keep concepts in instruction order. Inflected forms are mapped to search lemmas.
const actions: Record<VisualRequest["language"], Array<[RegExp, string]>> = {
  es: [[/\b(lav\w*)\b/giu, "lavar"], [/\b(cort\w*|pic\w*)\b/giu, "cortar"], [/\b(pel\w*)\b/giu, "pelar"], [/\b(mezcl\w*|remuev\w*|remov\w*)\b/giu, "mezclar"], [/\b(hierv\w*|herv\w*)\b/giu, "hervir"], [/\b(horne\w*)\b/giu, "hornear"], [/\b(sirv\w*|serv\w*)\b/giu, "servir"], [/\b(bat\w*)\b/giu, "batir"]],
  en: [[/\bwash\w*\b/giu, "wash"], [/\b(cut\w*|chop\w*|slice\w*)\b/giu, "cut"], [/\bpeel\w*\b/giu, "peel"], [/\b(mix\w*|stir\w*)\b/giu, "mix"], [/\bboil\w*\b/giu, "boil"], [/\bbak\w*\b/giu, "bake"], [/\bserv\w*\b/giu, "serve"]],
  fr: [[/\blav\w*\b/giu, "laver"], [/\bcoup\w*\b/giu, "couper"], [/mélang\p{L}*/giu, "mélanger"], [/\bbouill\w*\b/giu, "bouillir"], [/\bserv\w*\b/giu, "servir"]],
  de: [[/\bwasch\w*\b/giu, "waschen"], [/\bschneid\w*\b/giu, "schneiden"], [/\bmisch\w*\b/giu, "mischen"], [/\bkoch\w*\b/giu, "kochen"], [/\bback\w*\b/giu, "backen"]],
  it: [[/\blav\w*\b/giu, "lavare"], [/\btagli\w*\b/giu, "tagliare"], [/\bmescol\w*\b/giu, "mescolare"], [/\bboll\w*\b/giu, "bollire"], [/\bserv\w*\b/giu, "servire"]],
  pt: [[/\blav\w*\b/giu, "lavar"], [/\bcort\w*\b/giu, "cortar"], [/\bmistur\w*\b/giu, "misturar"], [/\bferv\w*\b/giu, "ferver"], [/\bass\w*\b/giu, "assar"], [/\bserv\w*\b/giu, "servir"]],
};
export function extractStepConcepts(input: VisualRequest): string[] {
  const located: Array<{ term: string; index: number }> = [];
  for (const [pattern, term] of actions[input.language]) {
    for (const match of input.stepText.matchAll(pattern)) located.push({ term, index: match.index! });
  }
  const instruction = input.stepText.toLocaleLowerCase(input.language);
  const simplifyWord = (value: string): string => {
    const normalized = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (normalized.length > 5 && normalized.endsWith("es")) return normalized.slice(0, -2);
    if (normalized.length > 4 && normalized.endsWith("s")) return normalized.slice(0, -1);
    return normalized;
  };
  for (const ingredient of input.ingredients) {
    const term = ingredient.toLocaleLowerCase(input.language)
      .replace(/^\s*[\d\s.,/½¼¾]+\s*(?:(?:kg|g|gr|ml|l|tbsp|tsp|cup[s]?|cucharadas?|cucharaditas?)\s+)?(?:de\s+)?/u, "")
      .trim();
    if (!term || term.length > 80) continue;
    const words = term.split(/\s+/u).filter(Boolean);
    const simplifiedTerm = words.map(simplifyWord).join(" ");
    const index = instruction.indexOf(term) >= 0
      ? instruction.indexOf(term)
      : instruction.split(/\s+/u).findIndex((word) => simplifyWord(word) === simplifiedTerm.split(" ")[0]);
    if (index >= 0) located.push({ term: simplifiedTerm || term, index });
  }
  return located.sort((a, b) => a.index - b.index).map(({ term }) => term).filter((term, index, all) => all.indexOf(term) === index).slice(0, 4);
}

const cache = new Map<string, { expires: number; value: StepVisual[] }>();
const pending = new Map<string, Promise<StepVisual[]>>();
async function cached(key: string, resolve: () => Promise<StepVisual[]>): Promise<StepVisual[]> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  if (pending.has(key)) return pending.get(key)!;
  const work = resolve().then((value) => {
    // A warm-instance cache is bounded; transient errors are never cached.
    if (cache.size >= 256) cache.delete(cache.keys().next().value!);
    cache.set(key, { value, expires: Date.now() + (value.length ? 3_600_000 : 60_000) });
    return value;
  }).finally(() => pending.delete(key));
  pending.set(key, work);
  return work;
}

async function getJson(url: string | URL, headers?: HeadersInit): Promise<unknown> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    const retry = Number(response.headers.get("retry-after"));
    throw new VisualProviderError("VISUAL_UPSTREAM_ERROR", response.status === 429 ? 429 : 502,
      response.status === 429 ? (Number.isFinite(retry) && retry > 0 ? retry : 60) : undefined);
  }
  return response.json();
}

const pictogramsSchema = z.array(z.object({
  _id: z.number().int().positive(), keywords: z.array(z.object({ keyword: z.string() })),
  sex: z.boolean().optional(), violence: z.boolean().optional(),
  categories: z.array(z.string()).optional(), tags: z.array(z.string()).optional(),
}));
async function pictogram(term: string, language: VisualRequest["language"]): Promise<StepVisual[]> {
  return cached(`arasaac:${language}:${term}`, async () => {
    const payload = await getJson(`https://api.arasaac.org/v1/pictograms/${language}/bestsearch/${encodeURIComponent(term)}`);
    const candidates = pictogramsSchema.parse(payload).filter((item) => !item.sex && !item.violence);
    const matches = candidates.filter((item) => item.keywords.some(({ keyword }) => keyword.toLocaleLowerCase(language) === term.toLocaleLowerCase(language)));
    // Bestsearch also returns cutting paper/hair. Prefer its culinary matches.
    const culinary = matches.filter((item) => [...(item.categories ?? []), ...(item.tags ?? [])]
      .some((tag) => ["food", "cookery", "cutlery", "feeding"].includes(tag)));
    const selected = culinary[0] ?? (matches.length === 1 ? matches[0] : candidates.length === 1 ? candidates[0] : undefined);
    if (!selected) return [];
    return [{ id: `arasaac-${selected._id}`, url: `https://static.arasaac.org/pictograms/${selected._id}/${selected._id}_500.png`,
      altText: term, type: "pictogram", orderIndex: 0,
      attribution: { author: "Sergio Palao · ARASAAC · Gobierno de Aragón", sourceUrl: `https://arasaac.org/pictograms/${language}/${selected._id}`, licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/" } }];
  });
}

export async function generatedPictogram(term: string): Promise<StepVisual[]> {
  try {
    const result = await generateRecipeImage({
      type: "ARASSAC_PICTOGRAM",
      promptText: `Simple cartoon pictogram of ${term}, clearly recognizable as a cooking action or ingredient`,
      options: { timeoutMs: 8_000 },
    });
    return [{
      id: `generated-pictogram-${term}`,
      url: result.imageUrl,
      altText: term,
      type: "pictogram",
      orderIndex: 0,
      attribution: { author: "NotCooked AI", sourceUrl: "https://notcooked.app" },
    }];
  } catch (error) {
    console.error("Generated pictogram fallback failed", { term, error: error instanceof Error ? error.message : error });
    return [];
  }
}

const photoSchema = z.object({ photos: z.array(z.object({
  id: z.number().int(), photographer: z.string(), url: z.string().url(),
  alt: z.string().nullable().optional(), src: z.object({ landscape: z.string().url() }),
})) });
const pexelsLocales = { en: "en-US", es: "es-ES", de: "de-DE", fr: "fr-FR", it: "it-IT", pt: "pt-PT" };
export async function resolveStepVisuals(input: VisualRequest): Promise<StepVisual[]> {
  if (input.mode === "pictograms") {
    if (process.env.ARASAAC_ENABLED === "false") throw new VisualProviderError("ARASAAC_NOT_ENABLED", 503);
    const terms = input.query ? [input.query] : extractStepConcepts(input);
    const items = await Promise.allSettled(terms.map((term) => pictogram(term, input.language)));
    const failed = items.find((result) => result.status === "rejected");
    if (items.length && items.every((result) => result.status === "rejected") && failed?.status === "rejected") throw failed.reason;
    return Promise.all(items.map(async (result, index) => {
      const arasaacVisual = result.status === "fulfilled" ? result.value[0] : undefined;
      if (arasaacVisual) return { ...arasaacVisual, id: `concept-${index}-${arasaacVisual.id}`, orderIndex: index };
      const generated = await generatedPictogram(terms[index]);
      return generated[0]
        ? { ...generated[0], id: `${generated[0].id}-${index}`, orderIndex: index }
        : { id: `text-${index}`, url: "", altText: terms[index], type: "pictogram" as const, orderIndex: index };
    }));
  }
  const key = process.env.PEXELS_API_KEY;
  if (!key) throw new VisualProviderError("PEXELS_NOT_CONFIGURED", 503);
  const query = (input.query ?? [...extractStepConcepts(input), ...input.ingredients].filter((term, index, all) => all.indexOf(term) === index).join(" "))
    .replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 160) || input.stepText.slice(0, 160);
  return cached(`pexels:${input.language}:${query}`, async () => {
    const url = new URL("https://api.pexels.com/v1/search");
    url.search = new URLSearchParams({ query, per_page: "1", orientation: "landscape", locale: pexelsLocales[input.language] }).toString();
    const payload = await getJson(url, { Authorization: key });
    const photo = photoSchema.parse(payload).photos[0];
    if (!photo) return [];
    if (new URL(photo.src.landscape).hostname !== "images.pexels.com" || new URL(photo.url).hostname !== "www.pexels.com") throw new VisualProviderError("INVALID_IMAGE_HOST");
    return [{ id: `pexels-${photo.id}`, url: photo.src.landscape, altText: query, type: "photo", orderIndex: 0,
      attribution: { author: photo.photographer, sourceUrl: photo.url } }];
  });
}
