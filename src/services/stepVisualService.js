 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { normalizeAppLanguage } from "@/models/language";


const responseSchema = z.object({ visuals: z.array(z.object({
  id: z.string(), url: z.union([z.literal(""), z.string().url()]), altText: z.string(),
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
  const { data } = await supabase.auth.getSession();
  const token = _optionalChain([data, 'access', _ => _.session, 'optionalAccess', _2 => _2.access_token]);
  if (!token) throw new Error("UNAUTHORIZED");
  const timeout = AbortSignal.timeout(9000);
  const response = await fetch("/api/context?operation=step-visuals", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new Error(`VISUALS_HTTP_${response.status}`);
  return responseSchema.parse(await response.json()).visuals ;
}
