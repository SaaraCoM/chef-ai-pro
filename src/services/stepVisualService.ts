import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { normalizeAppLanguage } from "@/models/language";
import type { VisualElement } from "@/models/visualElement";

const responseSchema = z.object({ visuals: z.array(z.object({
  id: z.string(), url: z.union([z.literal(""), z.string().url()]), altText: z.string(),
  type: z.enum(["pictogram", "photo"]), orderIndex: z.number().int().nonnegative(),
  attribution: z.object({ author: z.string(), sourceUrl: z.string().url(), licenseUrl: z.string().url().optional() }).optional(),
})).max(4) });

export async function requestStepVisuals(mode: "pictograms" | "photos", stepText: string,
  ingredients: string[], language: string, signal?: AbortSignal): Promise<VisualElement[]> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("UNAUTHORIZED");
  const timeout = AbortSignal.timeout(9000);
  const response = await fetch("/api/context?operation=step-visuals", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ mode, stepText, ingredients, language: normalizeAppLanguage(language) }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new Error(`VISUALS_HTTP_${response.status}`);
  return responseSchema.parse(await response.json()).visuals as VisualElement[];
}
