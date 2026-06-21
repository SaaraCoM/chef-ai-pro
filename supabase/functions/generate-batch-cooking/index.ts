import { corsHeadersFor } from "../_shared/cors.ts";
import { rateLimitResponse } from "../_shared/rateLimit.ts";
import { sanitizePositiveInteger, sanitizeText, sanitizeTextArray } from "../_shared/inputSanitizer.ts";
import { RequestBodyError, readJsonObjectBody } from "../_shared/requestBody.ts";

function getSupabaseAuthKey(): string {
  return Deno.env.get("SUPABASE_ANON_KEY")
    ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
    ?? "";
}

function hasPremiumEntitlement(profile: {
  plan?: string | null;
  is_creator?: boolean | null;
  subscription_status?: string | null;
  premium_expires_at?: string | null;
} | null | undefined): boolean {
  if (!profile) return false;
  if (profile.is_creator === true) return true;
  const expiresAt = profile.premium_expires_at ? new Date(profile.premium_expires_at).getTime() : null;
  const hasNotExpired = expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > Date.now());
  return profile.plan === "premium"
    && (profile.subscription_status === "active" || profile.subscription_status === "trialing")
    && hasNotExpired;
}

const SYSTEM_PROMPT = `Eres un experto en batch cooking. Diseñas planes semanales de cocina por lotes optimizando tiempo, compartiendo ingredientes entre recetas y ordenando las cocciones de mayor a menor temperatura/duración. Devuelves SOLO JSON válido UTF-8.`;

const SCHEMA = `Responde solo con JSON:
{
  "title": "",
  "summary": "",
  "totalTimeMinutes": 0,
  "servingsTotal": 0,
  "recipes": [
    { "title": "", "servings": 0, "mainIngredients": [""], "cookMinutes": 0, "notes": "" }
  ],
  "shoppingList": [ { "name": "", "quantity": 0, "unit": "" } ],
  "cookingOrder": [
    { "step": 1, "action": "", "timeMinutes": 0, "parallelWith": [""] }
  ],
  "storageTips": [""]
}`;

function extractJson(text: string): string {
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```\s*$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  return start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
}

function repairCommonJsonIssues(json: string): string {
  return json
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/[\u201C\u201D]/g, "\"")
    .replace(/[\u2018\u2019]/g, "'");
}

function parseModelJson(content: string): unknown {
  const json = extractJson(content);
  try {
    return JSON.parse(json);
  } catch (error) {
    try {
      return JSON.parse(repairCommonJsonIssues(json));
    } catch {
      console.error("bad batch cooking json", {
        error: error instanceof Error ? error.message : error,
        preview: json.slice(0, 1200),
      });
      throw new Error("model_json_invalid");
    }
  }
}

Deno.serve(async (req) => {
  const headers = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...headers, "Content-Type": "application/json" },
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
        status: 401, headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    // Server-side Premium check (batch cooking is premium-only).
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const limited = await rateLimitResponse(admin, u.user.id, "edge:generate-batch-cooking", headers);
    if (limited) return limited;
    const { data: profileRow } = await admin
      .from("profiles")
      .select("plan, is_creator, subscription_status, premium_expires_at")
      .eq("id", u.user.id)
      .maybeSingle();
    if (!hasPremiumEntitlement(profileRow)) {
      return new Response(JSON.stringify({ error: "Batch cooking es una función Premium." }), {
        status: 403, headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const body = await readJsonObjectBody(req);
    const mode = body?.mode === "consolidate" ? "consolidate" : "generate";
    const servings = sanitizePositiveInteger(body?.servings, 2, 1, 20);
    const meals = sanitizePositiveInteger(body?.meals, 8, 1, 30);
    const restrictions = sanitizeTextArray(body?.restrictions, 20, 80).join(", ");
    const tools = sanitizeTextArray(body?.tools, 20, 80).join(", ");
    const preferences = sanitizeText(body?.preferences, 500);
    const existingRecipes = sanitizeTextArray(body?.existingRecipes, 40, 300);

    const userPrompt = mode === "consolidate"
      ? `MODO CONSOLIDAR: tengo este conjunto de recetas planificadas para la semana:
${existingRecipes.map((r, i) => `${i + 1}. ${r}`).join("\n")}
Crea un plan de batch cooking que unifique la lista de la compra y ordene las cocciones para hacerlas todas en una sola jornada. Restricciones: ${restrictions || "(ninguna)"}. Utensilios: ${tools || "(estándar)"}.
${SCHEMA}`
      : `MODO GENERAR: diseña un plan de batch cooking para ${meals} comidas, ${servings} raciones por comida. Restricciones: ${restrictions || "(ninguna)"}. Utensilios: ${tools || "(estándar)"}. Preferencias: ${preferences || "(equilibrado)"}. Maximiza ingredientes compartidos.
${SCHEMA}`;

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Error interno" }), {
        status: 500, headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    const model = Deno.env.get("GEMINI_BATCH_MODEL") ?? "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 24000);
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.35, maxOutputTokens: 3072 },
      }),
    });
    clearTimeout(timeout);
    if (!resp.ok) {
      const txt = await resp.text();
      console.error("batch cooking error", resp.status, txt);
      return new Response(JSON.stringify({ error: "Error del proveedor de IA" }), {
        status: 500, headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    const data = await resp.json();
    const content: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    try {
      const plan = parseModelJson(content);
      return new Response(JSON.stringify({ plan }), {
        status: 200, headers: { ...headers, "Content-Type": "application/json" },
      });
    } catch {
      return new Response(JSON.stringify({ error: "La IA devolvio un JSON invalido. Intentalo de nuevo con una peticion mas concreta." }), {
        status: 502, headers: { ...headers, "Content-Type": "application/json" },
      });
    }
  } catch (e) {
    if (e instanceof RequestBodyError) {
      return new Response(JSON.stringify({ error: e.message, details: e.details }), {
        status: e.status,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    console.error("generate-batch-cooking error", e);
    return new Response(JSON.stringify({ error: "Error interno" }), {
      status: 500, headers: { ...headers, "Content-Type": "application/json" },
    });
  }
});
