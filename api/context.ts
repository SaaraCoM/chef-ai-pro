import { createClient } from "@supabase/supabase-js";
import { guardCors } from "../server/cors.js";
import { getSupabasePublicKey, getSupabaseUrl } from "../server/supabaseEnv.js";
import { assertUserRateLimit, RateLimitError } from "../server/rateLimit.js";
import { extractStepConcepts, generatedPictogram, resolveStepVisuals, visualRequestSchema, VisualProviderError, type VisualRequest } from "../server/stepVisuals.js";

interface Request {
  method?: string;
  query?: Record<string, string | string[]>;
  headers: Record<string, string | undefined>;
  body?: unknown;
}
interface Response {
  setHeader(name: string, value: string): void;
  status(code: number): Response;
  json(body: Record<string, unknown>): void;
  end(): void;
}
export function languageForCountry(country?: string): "es" | "en" {
  return country?.toUpperCase() === "ES" ? "es" : "en";
}

// Secondary per-instance guard; the existing DB rate limiter provides shared limits.
const windows = new Map<string, { count: number; until: number }>();
function limitBurst(uid: string): void {
  const now = Date.now();
  for (const [key, item] of windows) if (item.until <= now) windows.delete(key);
  const item = windows.get(uid) ?? { count: 0, until: now + 60_000 };
  if (item.count >= 30 || (!windows.has(uid) && windows.size >= 2000)) throw new RateLimitError(60, "step-visuals");
  item.count += 1;
  windows.set(uid, item);
}
export default async function handler(req: Request, res: Response): Promise<void> {
  res.setHeader("Cache-Control", "private, no-store");
  if (!guardCors(req, res)) return;
  const operation = req.query?.operation;
  if (req.method === "GET" && operation === "locale") {
    res.status(200).json({ language: languageForCountry(process.env.VERCEL === "1" ? req.headers["x-vercel-ip-country"] : undefined) });
    return;
  }
  if (operation !== "step-visuals") { res.status(404).json({ error: "NOT_FOUND" }); return; }
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); res.status(405).json({ error: "METHOD_NOT_ALLOWED" }); return; }
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) { res.status(401).json({ error: "UNAUTHORIZED" }); return; }
  const parsed = visualRequestSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "INVALID_VISUAL_REQUEST" }); return; }
  if (!getSupabaseUrl() || !getSupabasePublicKey()) { res.status(503).json({ error: "AUTH_NOT_CONFIGURED" }); return; }
  try {
    const client = createClient(getSupabaseUrl(), getSupabasePublicKey(), { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) { res.status(401).json({ error: "UNAUTHORIZED" }); return; }
    limitBurst(data.user.id);
    await assertUserRateLimit(data.user.id, "step-visuals");
    const visuals = await resolvePictogramsWithFallback(parsed.data);
    res.status(200).json({ visuals });
  } catch (error) {
    if (error instanceof RateLimitError) {
      res.setHeader("Retry-After", String(error.retryAfterSeconds));
      res.status(429).json({ error: "RATE_LIMITED" }); return;
    }
    if (error instanceof VisualProviderError) {
      if (error.retryAfter) res.setHeader("Retry-After", String(error.retryAfter));
      if (parsed.data.mode === "pictograms") {
        const visuals = await generateFallbackVisuals(parsed.data);
        res.status(200).json({ visuals });
        return;
      }
      res.status(error.status).json({ error: error.code }); return;
    }
    res.status(502).json({ error: "VISUAL_PROVIDER_UNAVAILABLE" });
  }
}

async function resolvePictogramsWithFallback(input: VisualRequest) {
  try {
    const visuals = await resolveStepVisuals(input);
    if (input.mode !== "pictograms") return visuals;
    return mergeGeneratedFallbacks(visuals);
  } catch (error) {
    if (input.mode !== "pictograms") throw error;
    return generateFallbackVisuals(input);
  }
}

async function generateFallbackVisuals(input: VisualRequest) {
  const terms = input.query ? [input.query] : extractStepConcepts(input);
  const generated = await Promise.all(terms.map((term, index) => generatedPictogram(term).then((items) => items[0] ? { ...items[0], id: `${items[0].id}-${index}`, orderIndex: index } : {
    id: `text-${index}`, url: "", altText: term, type: "pictogram" as const, orderIndex: index,
  })));
  return generated;
}

async function mergeGeneratedFallbacks(visuals: Awaited<ReturnType<typeof resolveStepVisuals>>) {
  return Promise.all(visuals.map(async (visual, index) => {
    if (visual.url) return visual;
    const generated = await generatedPictogram(visual.altText);
    return generated[0] ? { ...generated[0], id: `${generated[0].id}-${index}`, orderIndex: index } : visual;
  }));
}
