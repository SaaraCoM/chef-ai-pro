import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SYSTEM_PROMPT = `Eres NotCooked Chef. Convierte recetas externas en JSON valido para NotCooked. No inventes datos si faltan: usa valores razonables y marca cantidades ambiguas con quantity=0 y unit="". Devuelve solo JSON.`;

const SCHEMA = `{
  "title": "",
  "description": "",
  "ingredients": [{ "name": "", "quantity": 0, "unit": "", "substitutions": [] }],
  "steps": [{ "text": "", "timeMinutes": 0, "visualCue": "", "timerSeconds": 0, "stepIngredients": [] }],
  "servings": 2,
  "prep_time": 0,
  "cook_time": 0,
  "total_time": 0,
  "difficulty": "Facil",
  "tags": [],
  "source_url": "",
  "image_url": ""
}`;

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18000);
}

function extractJson(text: string): string {
  const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  return start >= 0 && end >= 0 ? clean.slice(start, end + 1) : clean;
}

function toRecipe(parsed: Record<string, unknown>) {
  const total = Number(parsed.total_time ?? parsed.prep_time ?? parsed.cook_time ?? 0) || 0;
  return {
    title: String(parsed.title || "Receta importada"),
    description: String(parsed.description || ""),
    source: "imported",
    sourceUrl: String(parsed.source_url || ""),
    importedAt: new Date().toISOString(),
    imageUrl: parsed.image_url ? String(parsed.image_url) : undefined,
    tags: Array.isArray(parsed.tags) ? parsed.tags.filter((item) => typeof item === "string") : [],
    summary: {
      whatItIs: String(parsed.description || ""),
      difficulty: String(parsed.difficulty || "Facil"),
      estimatedTimeMinutes: total,
    },
    assumptions: [],
    kcal: 0,
    servings: Number(parsed.servings ?? 2) || 2,
    baseServings: Number(parsed.servings ?? 2) || 2,
    ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [],
    tools: [],
    steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
    variations: [],
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const sourceUrl = typeof body?.url === "string" ? body.url.trim() : "";
    let sourceText = typeof body?.text === "string" ? body.text.trim() : "";

    if (sourceUrl) {
      try {
        const response = await fetch(sourceUrl, { headers: { "User-Agent": "NotCookedBot/1.0" } });
        if (response.ok) {
          const html = await response.text();
          sourceText = `${sourceText}\n\n${stripHtml(html)}`.trim();
        }
      } catch (error) {
        console.error("import url failed", error);
      }
    }

    if (!sourceText) {
      return new Response(JSON.stringify({ error: "No se ha podido leer automaticamente la receta. Pega aqui el texto y la procesaremos con IA." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Gemini no configurado" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const prompt = `URL original: ${sourceUrl || "(sin URL)"}
Texto de receta:
${sourceText.slice(0, 18000)}

Devuelve solo JSON con este esquema:
${SCHEMA}`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { role: "system", parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
    });

    if (!response.ok) {
      console.error("import recipe gemini error", response.status, await response.text());
      return new Response(JSON.stringify({ error: "Error del proveedor de IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
    const parsed = JSON.parse(extractJson(content));
    if (sourceUrl && !parsed.source_url) parsed.source_url = sourceUrl;

    return new Response(JSON.stringify({ recipe: toRecipe(parsed) }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("import-recipe error", error);
    return new Response(JSON.stringify({ error: "Fallo al importar receta" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
