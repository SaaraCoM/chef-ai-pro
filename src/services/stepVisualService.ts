import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { normalizeAppLanguage } from "@/models/language";
import type { VisualElement } from "@/models/visualElement";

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

export async function requestStepVisuals(mode: "pictograms" | "photos", stepText: string,
  ingredients: string[], language: string, signal?: AbortSignal): Promise<VisualElement[]> {
  return requestVisuals({ mode, stepText, ingredients, language: normalizeAppLanguage(language) }, signal);
}

export async function requestImageCommand(query: string, type: "pictogram" | "photo", signal?: AbortSignal): Promise<VisualElement[]> {
  const cleanQuery = query.normalize("NFC").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!cleanQuery) return [];
  return requestVisuals({ command: `[API_IMAGE: ${JSON.stringify({ query: cleanQuery, type })}]` }, signal);
}

async function requestVisuals(body: Record<string, unknown>, signal?: AbortSignal): Promise<VisualElement[]> {
  let { data } = await supabase.auth.getSession();
  if (!data.session) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    data = (await supabase.auth.getSession()).data;
  }
  const token = data.session?.access_token;
  if (!token) throw new Error("UNAUTHORIZED");
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 60_000);
  const abortFromCaller = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", abortFromCaller, { once: true });
  try {
    const response = await fetch("/api/context?operation=step-visuals", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`VISUALS_HTTP_${response.status}`);
    return responseSchema.parse(await response.json()).visuals as VisualElement[];
  } finally {
    globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}
