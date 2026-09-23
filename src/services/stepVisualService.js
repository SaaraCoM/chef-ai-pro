 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { normalizeAppLanguage } from "@/models/language";


const imageUrlSchema = z.union([
  z.literal(""),
  z.string().url(),
  z.string().regex(/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i),
]);
const responseSchema = z.object({ visuals: z.array(z.object({
  id: z.string(), url: imageUrlSchema, altText: z.string(),
  type: z.enum(["pictogram", "photo"]), orderIndex: z.number().int().nonnegative(),
  attribution: z.object({ author: z.string(), sourceUrl: z.string().url(), licenseUrl: z.string().url().optional() }).optional(),
})).max(4) });

export async function requestStepVisuals(mode, stepText,
  ingredients, language, signal) {
  return requestVisuals({ mode, stepText, ingredients, language: normalizeAppLanguage(language) }, signal);
}

export async function requestImageCommand(query, type, signal) {
  const cleanQuery = query.normalize("NFC").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!cleanQuery) return [];
  return requestVisuals({ command: `[API_IMAGE: ${JSON.stringify({ query: cleanQuery, type })}]` }, signal);
}

async function requestVisuals(body, signal) {
  let { data } = await supabase.auth.getSession();
  if (!data.session) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    data = (await supabase.auth.getSession()).data;
  }
  const token = _optionalChain([data, 'access', _ => _.session, 'optionalAccess', _2 => _2.access_token]);
  if (!token) throw new Error("UNAUTHORIZED");
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 60000);
  const abortFromCaller = () => controller.abort();
  if (_optionalChain([signal, 'optionalAccess', _3 => _3.aborted])) controller.abort();
  _optionalChain([signal, 'optionalAccess', _4 => _4.addEventListener, 'call', _5 => _5("abort", abortFromCaller, { once: true })]);
  try {
    const response = await fetch("/api/context?operation=step-visuals", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`VISUALS_HTTP_${response.status}`);
    return responseSchema.parse(await response.json()).visuals ;
  } finally {
    globalThis.clearTimeout(timeoutId);
    _optionalChain([signal, 'optionalAccess', _6 => _6.removeEventListener, 'call', _7 => _7("abort", abortFromCaller)]);
  }
}
