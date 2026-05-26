import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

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
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await sb.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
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
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      console.error("generate-recipe: missing LOVABLE_API_KEY");
      return new Response(JSON.stringify({ error: "Error interno del servidor" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserPrompt(body) },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (resp.status === 429) {
      return new Response(JSON.stringify({ error: "Demasiadas solicitudes, espera un momento." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (resp.status === 402) {
      return new Response(JSON.stringify({ error: "Sin créditos de IA. Añade fondos al workspace." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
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
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    let parsed: unknown;
    try { parsed = JSON.parse(extractJson(content)); }
    catch (e) {
      console.error("Bad JSON from model", content);
      return new Response(JSON.stringify({ error: "La IA devolvió un JSON inválido" }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ recipe: parsed }), {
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