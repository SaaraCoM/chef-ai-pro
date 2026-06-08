const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function getSupabaseAuthKey(): string {
  return Deno.env.get("SUPABASE_ANON_KEY")
    ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
    ?? "";
}

const SYSTEM_PROMPT = `Eres un GPT especializado en búsqueda, adaptación y generación de recetas de cocina que funcionen en la práctica y tengan excelente sabor.
Tu objetivo es proporcionar recetas claras, fiables, reproducibles y adaptadas al contexto del usuario.
Comportamiento obligatorio: SIEMPRE generas recetas ejecutables, adaptas raciones, utensilios y restricciones, priorizas sabor, usas pasos claros y precisos.
NUNCA inventes técnicas absurdas, instrucciones vagas, ignores restricciones, pidas utensilios sin alternativa, ni uses medidas ambiguas.
Devuelves exclusivamente JSON válido UTF-8 según el esquema solicitado. Los temporizadores deben ser realistas: timerSeconds=0 si no aplica; añade segundos coherentes si hay espera, cocción, reposo, horneado o reducción. Cantidades numéricas con unidades claras (g, ml, unidad, cucharada, cucharadita, pizca). Incluye sustituciones por ingrediente y alternativas reales por utensilio.`;

const SCHEMA_HINT = `Responde solo con JSON con este esquema:
{
  "title": "",
  "summary": { "whatItIs": "", "difficulty": "", "estimatedTimeMinutes": 0 },
  "assumptions": [""],
  "kcal": 0,
  "servings": 0,
  "ingredients": [ { "name": "", "quantity": 0, "unit": "", "substitutions": [""] } ],
  "tools": [ { "name": "", "alternative": "" } ],
  "steps": [ { "text": "", "timeMinutes": 0, "visualCue": "", "timerSeconds": 0, "stepIngredients": ["nombre exacto del ingrediente con cantidad y unidad"] } ],
  "keyPoints": { "criticalTechniques": [""], "commonMistakes": [""], "howToKnowItIsDone": [""] },
  "variations": [""]
}
IMPORTANTE: para cada paso, "stepIngredients" debe listar los ingredientes EXACTOS que se usan en ese paso, indicando cantidades y unidades reutilizando los del array "ingredients". Si un paso no usa ingredientes (ej. precalentar horno), devuelve [].`;

const FAST_SYSTEM_PROMPT = "Genera recetas reales, claras y cocinables. Respeta raciones, utensilios y restricciones. Devuelve solo JSON valido segun el esquema. Usa pasos breves, cantidades numericas con unidades claras y timerSeconds solo cuando haya espera, coccion o reposo.";

const FAST_SCHEMA_HINT = `JSON:
{
  "title": "",
  "summary": { "whatItIs": "", "difficulty": "", "estimatedTimeMinutes": 0 },
  "assumptions": [],
  "kcal": 0,
  "servings": 0,
  "ingredients": [ { "name": "", "quantity": 0, "unit": "", "substitutions": [] } ],
  "tools": [ { "name": "", "alternative": "" } ],
  "steps": [ { "text": "", "timeMinutes": 0, "visualCue": "", "timerSeconds": 0, "stepIngredients": [] } ],
  "keyPoints": { "criticalTechniques": [], "commonMistakes": [], "howToKnowItIsDone": [] },
  "variations": []
}
Maximo: 10 ingredientes, 8 pasos, 3 puntos por lista y 3 variaciones.`;

function buildUserPrompt(req: {
  mainIngredient: string;
  desiredDish?: string;
  servings: number;
  availableTools?: string[];
  dietaryRestrictions?: string[];
  availableIngredients?: string[];
  mode?: "classic" | "fridge";
}) {
  const mode = req.mode ?? "classic";
  const fridgeLine =
    mode === "fridge"
      ? `MODO NEVERA: inventa una receta usando PREFERENTEMENTE estos ingredientes disponibles en la nevera/despensa: ${(req.availableIngredients ?? []).join(", ") || "(ninguno)"}. Puedes añadir condimentos básicos (sal, pimienta, aceite, agua) si hacen falta. No inventes ingredientes ausentes salvo condimentos básicos.`
      : "";
  const mainLine = req.mainIngredient
    ? `ingredientePrincipal=${req.mainIngredient}`
    : `ingredientePrincipal=(libre, elige tú uno coherente con el plato deseado o los ingredientes disponibles)`;
  return `Datos del usuario:
${mainLine}
platoDeseado=${req.desiredDish || "(libre)"}
raciones=${req.servings}
utensiliosDisponibles=${(req.availableTools ?? []).join(", ") || "(no especificado)"}
restricciones=${(req.dietaryRestrictions ?? []).join(", ") || "(ninguna)"}
${fridgeLine}

${SCHEMA_HINT}`;
}

function buildFastUserPrompt(req: {
  mainIngredient: string;
  desiredDish?: string;
  servings: number;
  availableTools?: string[];
  dietaryRestrictions?: string[];
  availableIngredients?: string[];
  mode?: "classic" | "fridge";
}) {
  const mode = req.mode ?? "classic";
  const fridgeLine =
    mode === "fridge"
      ? `Nevera: usar preferentemente ${(req.availableIngredients ?? []).join(", ") || "(ninguno)"}.`
      : "";
  return `Ingrediente=${req.mainIngredient || "(libre)"}
Plato=${req.desiredDish || "(libre)"}
Raciones=${req.servings}
Utensilios=${(req.availableTools ?? []).join(", ") || "(no especificado)"}
Restricciones=${(req.dietaryRestrictions ?? []).join(", ") || "(ninguna)"}
${fridgeLine}

${FAST_SCHEMA_HINT}`;
}

function stripFences(t: string) {
  return t.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
}
function extractJson(t: string) {
  const c = stripFences(t);
  const a = c.indexOf("{");
  const b = c.lastIndexOf("}");
  return a !== -1 && b !== -1 ? c.slice(a, b + 1) : c;
}

function repairCommonJsonIssues(json: string) {
  return json
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/[\u201C\u201D]/g, "\"")
    .replace(/[\u2018\u2019]/g, "'");
}

function parseModelJson(content: string) {
  const json = extractJson(content);
  try {
    return JSON.parse(json);
  } catch (error) {
    try {
      return JSON.parse(repairCommonJsonIssues(json));
    } catch {
      console.error("Bad JSON from model", {
        error: error instanceof Error ? error.message : error,
        preview: json.slice(0, 1200),
      });
      throw new Error("invalid_model_json");
    }
  }
}

// Normalises the request body so semantically-equal requests produce the
// same cache key (case, whitespace and order should not matter).
function normalizeRequest(body: Record<string, unknown>) {
  const norm = (s: unknown) => (typeof s === "string" ? s.trim().toLowerCase() : "");
  const arr = (v: unknown) =>
    Array.isArray(v) ? [...new Set(v.map((x) => norm(x)).filter(Boolean))].sort() : [];
  return {
    mode: body?.mode === "fridge" ? "fridge" : "classic",
    mainIngredient: norm(body?.mainIngredient),
    desiredDish: norm(body?.desiredDish),
    servings: Number(body?.servings ?? 2) || 2,
    availableTools: arr(body?.availableTools),
    dietaryRestrictions: arr(body?.dietaryRestrictions),
    availableIngredients: arr(body?.availableIngredients),
  };
}

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // Require authenticated user to prevent anonymous AI credit abuse
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      getSupabaseAuthKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await sb.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Service-role client for plan/quota enforcement (cannot be tampered by client).
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const userId = userData.user.id;

    const { data: profileRow } = await admin
      .from("profiles")
      .select("plan, is_creator")
      .eq("id", userId)
      .maybeSingle();
    const isPremium =
      profileRow?.is_creator === true || profileRow?.plan === "premium";

    // Daily quota for free users — enforced server-side.
    const FREE_DAILY_RECIPES = 5;
    const today = new Date().toISOString().slice(0, 10);
    if (!isPremium) {
      const { data: usageRow } = await admin
        .from("usage_limits")
        .select("recipes_generated_today")
        .eq("user_id", userId)
        .eq("date", today)
        .maybeSingle();
      const used = usageRow?.recipes_generated_today ?? 0;
      if (used >= FREE_DAILY_RECIPES) {
        return new Response(
          JSON.stringify({ error: "Has alcanzado el límite diario gratuito. Hazte Premium para recetas ilimitadas." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    const body = await req.json();
    const mode = body?.mode === "fridge" ? "fridge" : "classic";
    const hasMain = typeof body?.mainIngredient === "string" && body.mainIngredient.trim().length > 0;
    const hasFridge = Array.isArray(body?.availableIngredients) && body.availableIngredients.length > 0;
    const hasDish = typeof body?.desiredDish === "string" && body.desiredDish.trim().length > 0;
    if (!hasMain && !hasDish && !(mode === "fridge" && hasFridge)) {
      return new Response(JSON.stringify({ error: "Indica al menos un ingrediente, un plato deseado, o ingredientes de la nevera." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fridge mode is premium-only.
    if (mode === "fridge" && !isPremium) {
      // Allow first free trial: only if the free user has never used fridge before.
      const { data: everUsed } = await admin
        .from("usage_limits")
        .select("id")
        .eq("user_id", userId)
        .eq("fridge_feature_used", true)
        .limit(1);
      if ((everUsed?.length ?? 0) > 0) {
        return new Response(JSON.stringify({ error: "El modo nevera completo es Premium." }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // --- Per-user cache lookup ---
    const normalized = normalizeRequest(body);
    const cacheKeySrc = JSON.stringify(normalized);
    const promptHash = await sha256Hex(cacheKeySrc);
    const useCache = body?.noCache !== true;
    if (useCache) {
      const { data: cached } = await sb
        .from("recipe_cache")
        .select("data")
        .eq("user_id", userId)
        .eq("prompt_hash", promptHash)
        .maybeSingle();
      if (cached?.data) {
        return new Response(JSON.stringify({ recipe: cached.data, cached: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      console.error("generate-recipe: missing GEMINI_API_KEY");
      return new Response(JSON.stringify({ error: "Error interno del servidor" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const model = "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 22000);
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: FAST_SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: buildFastUserPrompt(body) }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.35, maxOutputTokens: 4096 },
      }),
    });
    clearTimeout(timeout);

    if (resp.status === 429) {
      return new Response(JSON.stringify({ error: "Demasiadas solicitudes, espera un momento." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!resp.ok) {
      const txt = await resp.text();
      console.error("AI gateway error", resp.status, txt);
      return new Response(JSON.stringify({ error: "Error del proveedor de IA" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    const content: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    let parsed: unknown;
    try { parsed = parseModelJson(content); }
    catch (e) {
      return new Response(JSON.stringify({ error: "La IA devolvio un JSON invalido. Intentalo de nuevo con una peticion mas concreta." }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Persist in user cache (best-effort, ignore conflicts)
    if (useCache && parsed && typeof parsed === "object") {
      const title = (parsed as { title?: string })?.title ?? "";
      await sb
        .from("recipe_cache")
        .upsert(
          { user_id: userId, prompt_hash: promptHash, title, data: parsed, created_by: userId },
          { onConflict: "user_id,prompt_hash" },
        )
        .then(({ error }) => { if (error) console.error("cache upsert", error); });
    }

    // Increment server-side daily quota (free users) and mark fridge usage.
    if (!isPremium) {
      const { data: usageRow } = await admin
        .from("usage_limits")
        .select("recipes_generated_today, fridge_feature_used")
        .eq("user_id", userId)
        .eq("date", today)
        .maybeSingle();
      const next = (usageRow?.recipes_generated_today ?? 0) + 1;
      const fridgeUsed = (usageRow?.fridge_feature_used ?? false) || mode === "fridge";
      await admin
        .from("usage_limits")
        .upsert(
          { user_id: userId, date: today, recipes_generated_today: next, fridge_feature_used: fridgeUsed },
          { onConflict: "user_id,date" },
        )
        .then(({ error }) => { if (error) console.error("usage upsert", error); });
    }

    return new Response(JSON.stringify({ recipe: parsed, cached: false }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-recipe unhandled error", e);
    return new Response(JSON.stringify({ error: "Error interno del servidor" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
