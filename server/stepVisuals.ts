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
  const located: Array<{ term: string; index: number; action?: boolean }> = [];
  const ingredientSpans: Array<{ start: number; end: number }> = [];
  for (const [pattern, term] of actions[input.language]) {
    for (const match of input.stepText.matchAll(pattern)) located.push({ term, index: match.index!, action: true });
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
    for (let start = instruction.indexOf(term); start >= 0; start = instruction.indexOf(term, start + term.length)) {
      ingredientSpans.push({ start, end: start + term.length });
    }
    const index = instruction.indexOf(term) >= 0
      ? instruction.indexOf(term)
      : [...instruction.matchAll(/[\p{L}\p{N}]+/gu)]
        .find((match) => simplifyWord(match[0]) === simplifiedTerm.split(" ")[0])?.index ?? -1;
    // Preserve compound labels for the exact catalogue lookup and AI fallback.
    if (index >= 0) located.push({ term: words.length > 1 ? term : simplifiedTerm || term, index });
  }
  return located.filter(item => !item.action || !ingredientSpans.some(span => item.index >= span.start && item.index < span.end))
    .sort((a, b) => a.index - b.index).map(({ term }) => term).filter((term, index, all) => all.indexOf(term) === index).slice(0, 4);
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
  // ARASAAC bestsearch uses 404 + [] for a valid search without matches.
  if (response.status === 404) return [];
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
const searchStopWords = new Set(["o", "u", "y", "de", "del", "la", "el", "los", "las", "un", "una", "con", "sin", "al", "a", "en", "para", "or", "and", "of", "the", "with", "kg", "g", "gr", "ml", "l"]);
function normalizeConcept(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}
function conceptWords(value: string): string[] {
  return normalizeConcept(value).split(" ").filter(word => word.length > 1 && !searchStopWords.has(word) && !/^\d+$/.test(word));
}
function sameWord(a: string, b: string): boolean {
  return a === b || a === `${b}s` || b === `${a}s` || a === `${b}es` || b === `${a}es`;
}
export function pictogramSearchTerms(term: string): string[] {
  const full = normalizeConcept(term);
  const alternatives = term.split(/[()[\]]|\b(?:o|u|or)\b/iu).map(normalizeConcept).filter(Boolean);
  const synonyms: string[] = [];
  const generalizations: string[] = [];
  for (const alternative of alternatives) {
    const rule = culinaryConcepts.find(({ names }) => names.includes(alternative));
    if (rule) {
      synonyms.push(...(rule.synonyms ?? rule.names));
      generalizations.push(...rule.generalizations);
    } else {
      // Strip only known preparation adjectives, never arbitrary words in a compound.
      const base = alternative.replace(/\s+(?:frescos?|frescas?|picados?|picadas?|troceados?|troceadas?|rallados?|ralladas?|finos?|finas?)$/u, "");
      if (base !== alternative) generalizations.push(base);
    }
  }
  return [full, ...alternatives, ...generalizations, ...synonyms]
    .filter((value, index, all) => value && all.indexOf(value) === index).slice(0, 12);
}
// These are visual search equivalents, not ingredient substitution advice.
const culinaryConcepts = [
  { names: ["polvo para hornear", "polvos para hornear", "polvo de hornear", "levadura quimica", "impulsor quimico", "levadura"], generalizations: [] },
  { names: ["harina de trigo", "harina de maiz", "harina de arroz", "harina de avena", "harina integral", "harina de trigo integral"], generalizations: ["harina"], synonyms: [] },
  { names: ["tableta de chocolate", "tabletas de chocolate", "chocolate negro", "chocolate con leche", "chocolate blanco"], generalizations: ["chocolate"], synonyms: [] },
  { names: ["maicena", "almidon de maiz", "fecula de maiz"], generalizations: ["harina"] },
  { names: ["azucar glas", "azucar glass", "azucar impalpable", "azucar en polvo"], generalizations: ["azucar"] },
  { names: ["aceite de oliva", "aceite de oliva virgen extra"], generalizations: ["aceite"] },
  { names: ["pan rallado"], generalizations: ["pan"] },
  { names: ["leche en polvo"], generalizations: ["leche"] },
  { names: ["tomate triturado", "pure de tomate"], generalizations: ["tomate"] },
  { names: ["patata", "papa"], generalizations: [] },
  { names: ["judias verdes", "ejotes", "chauchas"], generalizations: [] },
  { names: ["garbanzos cocidos", "garbanzo cocido"], generalizations: ["garbanzo"] },
];
function choosePictogram(payload: unknown, term: string) {
  const normalized = normalizeConcept(term);
  const words = conceptWords(term);
  return pictogramsSchema.parse(payload).filter(item => !item.sex && !item.violence)
    .map(item => {
      let score = 0;
      for (const { keyword } of item.keywords) {
        const key = normalizeConcept(keyword);
        const keyWords = conceptWords(keyword);
        if (key === normalized) score = Math.max(score, 10000);
        if (words.length && words.length === keyWords.length
          && words.every((word, index) => sameWord(word, keyWords[index]))) score = Math.max(score, 1000);
      }
      const culinary = [...(item.categories ?? []), ...(item.tags ?? [])].some(tag => ["food", "cookery", "cutlery", "feeding"].includes(tag));
      return { item, score: score ? score + (culinary ? 10 : 0) : 0 };
    }).filter(result => result.score > 0).sort((a, b) => b.score - a.score || a.item._id - b.item._id)[0]?.item;
}
async function pictogram(term: string, language: VisualRequest["language"]): Promise<StepVisual[]> {
  return cached(`arasaac:semantic-v3:${language}:${term}`, async () => {
    const queries = pictogramSearchTerms(term);
    const search = async (query: string) => choosePictogram(await getJson(`https://api.arasaac.org/v1/pictograms/${language}/bestsearch/${encodeURIComponent(query)}`), query);
    let selected = await search(queries[0]);
    if (!selected && queries.length > 1) {
      const results = await Promise.allSettled(queries.slice(1).map(search));
      // Promise.allSettled preserves search priority even when responses arrive out of order.
      selected = results.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : [])[0];
    }
    if (!selected) return [];
    return [{ id: `arasaac-${selected._id}`, url: `https://static.arasaac.org/pictograms/${selected._id}/${selected._id}_500.png`,
      altText: term, type: "pictogram", orderIndex: 0,
      attribution: { author: "Sergio Palao · ARASAAC · Gobierno de Aragón", sourceUrl: `https://arasaac.org/pictograms/${language}/${selected._id}`, licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/" } }];
  });
}


export async function generatedPictogram(term: string): Promise<StepVisual[]> {
  return cached(`generated-pictogram:v3:${term}`, async () => {
    const representation = /\bclaraval\b/u.test(normalizeConcept(term))
      ? "Para claraval, representa un sobre sencillo y cerrado, claramente reconocible, sin marca ni texto."
      : "El objeto o la acción deben reconocerse sin leer texto. No representes palabras aisladas del nombre compuesto.";
    const result = await generateRecipeImage({
      type: "ARASSAC_PICTOGRAM",
      // Leave room for the full-label and partial catalogue searches.
      options: { timeoutMs: 40_000 },
      promptText: `Pictograma original y sencillo de este concepto culinario: ${term}. Representa solo esa acción o ingrediente. ${representation}`,
    });
    if (!result.imageUrl) throw new VisualProviderError("IMAGE_GENERATION_FAILED");
    return [{ id: `generated-pictogram-${term}`, url: result.imageUrl, altText: term,
      type: "pictogram", orderIndex: 0 }];
  });
}

export async function resolveStepVisuals(input: VisualRequest): Promise<StepVisual[]> {
  if (input.mode === "pictograms") {
    const concepts = input.query ? [input.query] : extractStepConcepts(input);
    const terms = concepts.length ? concepts : [input.stepText];
    // An unavailable catalogue must not prevent the independent AI fallback.
    return Promise.all(terms.map(async (term, index) => {
      let visuals: StepVisual[] = [];
      try { visuals = await pictogram(term, input.language); } catch { /* Try AI below. */ }
      if (!visuals.length) visuals = await generatedPictogram(term);
      return { ...visuals[0], id: `concept-${index}-${visuals[0].id}`, orderIndex: index };
    }));
  }
  return cached(`generated-step:v2:${JSON.stringify(input)}`, async () => {
    const result = await generateRecipeImage({
      type: "STEP_REFERENCE",
      promptText: `Referencia del paso de cocina: ${input.stepText}. Ingredientes disponibles: ${input.ingredients.join(", ")}. Muestra exactamente la acción de este paso, no el plato terminado salvo que se indique servir.`,
    });
    if (!result.imageUrl) throw new VisualProviderError("IMAGE_GENERATION_FAILED");
    return [{ id: "generated-step", url: result.imageUrl, altText: input.stepText, type: "photo", orderIndex: 0 }];
  });
}
