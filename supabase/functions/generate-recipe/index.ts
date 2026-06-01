import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SYSTEM_PROMPT = `Eres un GPT especializado en búsqueda, adaptación y generación de recetas de cocina que funcionen en la práctica y tengan excelente sabor.
Tu objetivo es proporcionar recetas claras, fiables, reproducibles y adaptadas al contexto del usuario.
Comportamiento obligatorio: SIEMPRE generas recetas ejecutables, adaptas raciones, utensilios y restricciones, priorizas sabor, usas pasos claros y precisos.
NUNCA inventes técnicas absurdas, instrucciones vagas, ignores restricciones, pidas utensilios sin alternativa, ni uses medidas ambiguas.
Devuelves EXCLUSIVAMENTE JSON válido UTF-8 según el esquema solicitado, SIN markdown, SIN backticks, SIN texto adicional. Los temporizadores deben ser realistas: timerSeconds=0 si no aplica; añade segundos coherentes si hay espera, cocción, reposo, horneado o reducción. Cantidades numéricas con unidades claras (g, ml, unidad, cucharada, cucharadita, pizca). Incluye sustituciones por ingrediente y alternativas reales por utensilio.`;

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

const MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash-lite";
const FREE_DAILY_LIMIT = 5;
const MAX_PROMPT_CHARS = 4000;
const MAX_OUTPUT_TOKENS = 8192;

function norm(s: unknown): string {
  return String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}
function normList(a: unknown): string[] {
  if (!Array.isArray(a)) return [];
  return Array.from(new Set(a.map((x) => norm(x)).filter(Boolean))).sort();
}
async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function computePromptHash(req: Record<string, unknown>): Promise<string> {
  const payload = JSON.stringify({
    v: 1,
    model: MODEL,
    mode: req.mode === "fridge" ? "fridge" : "classic",
    main: norm(req.mainIngredient),
    dish: norm(req.desiredDish),
    servings: Number(req.servings) || 0,
    tools: normList(req.availableTools),
    diet: normList(req.dietaryRestrictions),
    fridge: normList(req.availableIngredients),
  });
  return await sha256Hex(payload);
}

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
  const prompt = `Datos del usuario:
${mainLine}
platoDeseado=${req.desiredDish || "(libre)"}
raciones=${req.servings}
utensiliosDisponibles=${(req.availableTools ?? []).join(", ") || "(no especificado)"}
restricciones=${(req.dietaryRestrictions ?? []).join(", ") || "(ninguna)"}
${fridgeLine}

${SCHEMA_HINT}`;
  return prompt.length > MAX_PROMPT_CHARS ? prompt.slice(0, MAX_PROMPT_CHARS) : prompt;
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  let sb: ReturnType<typeof import("npm:@supabase/supabase-js@2").createClient> | null = null;
  let userId: string | null = null;

  const logUsage = async (status: string) => {
    if (!sb || !userId) return;
    try {
      await sb.from("ai_usage_logs").insert({
        user_id: userId,
        feature: "generate-recipe",
        model: MODEL,
        status,
      });
    } catch (e) {
      console.error("ai_usage_logs insert failed", e);
    }
  };

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json(401, { error: "Unauthorized" });
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await sb.auth.getUser();
    if (userErr || !userData?.user) return json(401, { error: "Unauthorized" });
    userId = userData.user.id;

    const body = await req.json();
    const mode = body?.mode === "fridge" ? "fridge" : "classic";
    const hasMain = typeof body?.mainIngredient === "string" && body.mainIngredient.trim().length > 0;
    const hasFridge = Array.isArray(body?.availableIngredients) && body.availableIngredients.length > 0;
    const hasDish = typeof body?.desiredDish === "string" && body.desiredDish.trim().length > 0;
    if (!hasMain && !hasDish && !(mode === "fridge" && hasFridge)) {
      return json(400, { error: "Indica al menos un ingrediente, un plato deseado, o ingredientes de la nevera." });
    }

    // Server-side freemium enforcement: check user's plan + daily count
    const { data: profile } = await sb
      .from("profiles")
      .select("plan, subscription_status, is_creator")
      .eq("id", userId)
      .maybeSingle();
    const isPremium =
      profile?.is_creator === true ||
      profile?.plan === "premium" ||
      profile?.subscription_status === "active";

    if (!isPremium) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: usage } = await sb
        .from("usage_limits")
        .select("recipes_generated_today")
        .eq("user_id", userId)
        .eq("date", today)
        .maybeSingle();
      const used = usage?.recipes_generated_today ?? 0;
      if (used >= FREE_DAILY_LIMIT) {
        await logUsage("rate_limited");
        return json(429, { error: `Has alcanzado el límite gratuito de ${FREE_DAILY_LIMIT} recetas/día. Hazte Premium para generar sin límites.` });
      }
    }

    // ---- Shared cache lookup: if any user already generated this exact request, reuse it.
    const promptHash = await computePromptHash(body);
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const sbAdmin = serviceKey
      ? createClient(Deno.env.get("SUPABASE_URL")!, serviceKey)
      : null;
    try {
      const { data: cached } = await sb
        .from("recipe_cache")
        .select("data, hits")
        .eq("prompt_hash", promptHash)
        .maybeSingle();
      if (cached && (cached as { data?: unknown }).data) {
        if (sbAdmin) {
          const curHits = (cached as { hits?: number }).hits ?? 1;
          await sbAdmin
            .from("recipe_cache")
            .update({ hits: curHits + 1, updated_at: new Date().toISOString() })
            .eq("prompt_hash", promptHash);
        }
        await logUsage("cache_hit");
        return json(200, { recipe: (cached as { data: unknown }).data, cached: true });
      }
    } catch (e) {
      console.error("recipe_cache lookup failed", e);
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      console.error("generate-recipe: missing GEMINI_API_KEY");
      await logUsage("config_error");
      return json(500, { error: "Error interno del servidor" });
    }

    const userPrompt = buildUserPrompt(body);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { role: "system", parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          responseMimeType: "application/json",
        },
      }),
    });

    if (resp.status === 429) {
      await logUsage("provider_rate_limited");
      return json(429, { error: "No se ha podido generar la receta ahora mismo. Inténtalo de nuevo en unos minutos." });
    }
    if (!resp.ok) {
      const txt = await resp.text();
      console.error("Gemini error", resp.status, txt);
      await logUsage("provider_error");
      return json(502, { error: "No se ha podido generar la receta ahora mismo. Inténtalo de nuevo en unos minutos." });
    }

    const data = await resp.json();
    const finishReason: string | undefined = data?.candidates?.[0]?.finishReason;
    const content: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p?.text ?? "").join("") ?? "";
    if (finishReason && finishReason !== "STOP") {
      console.error("Gemini finishReason", finishReason, "len", content.length);
      await logUsage(`truncated_${finishReason.toLowerCase()}`);
      return json(502, { error: "La receta es demasiado larga. Inténtalo de nuevo o reduce las raciones." });
    }
    let parsed: unknown;
    try { parsed = JSON.parse(extractJson(content)); }
    catch (e) {
      console.error("Bad JSON from model", content);
      await logUsage("bad_json");
      return json(502, { error: "La IA devolvió un JSON inválido" });
    }

    await logUsage("success");
    if (sbAdmin && parsed && typeof (parsed as { title?: string }).title === "string") {
      try {
        await sbAdmin.from("recipe_cache").insert({
          prompt_hash: promptHash,
          title: (parsed as { title: string }).title,
          data: parsed,
          created_by: userId,
        });
      } catch (e) {
        console.error("recipe_cache insert failed", e);
      }
    }
    return json(200, { recipe: parsed });
  } catch (e) {
    console.error("generate-recipe unhandled error", e);
    await logUsage("unhandled_error");
    return json(500, { error: "Error interno del servidor" });
  }
});