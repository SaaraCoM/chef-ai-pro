import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SYSTEM_PROMPT = `Convierte recetas externas en JSON valido para NotCooked. No inventes datos si faltan: usa valores razonables y marca cantidades ambiguas con quantity=0 y unit="". Devuelve solo JSON.`;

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

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#38;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function extractJsonLd(html: string): string {
  const blocks: string[] = [];
  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    const content = decodeHtmlEntities(match[1] ?? "").trim();
    if (!content) continue;
    if (content.toLowerCase().includes("recipe")) {
      blocks.push(content);
    }
  }

  return blocks.join("\n\n").slice(0, 12000);
}

function extractMetaContent(html: string): string {
  const values: string[] = [];
  const metaRegex = /<meta\s+[^>]*(?:property|name)=["'](?:og:title|og:description|description|twitter:title|twitter:description)["'][^>]*content=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = metaRegex.exec(html)) !== null) {
    const content = decodeHtmlEntities(match[1] ?? "").trim();
    if (content) values.push(content);
  }

  return values.join("\n").slice(0, 3000);
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18000);
}

function buildSourceTextFromHtml(html: string): string {
  return [extractJsonLd(html), extractMetaContent(html), stripHtml(html)]
    .filter((part) => part.trim().length > 0)
    .join("\n\n")
    .slice(0, 22000);
}

function slugHint(sourceUrl: string): string {
  try {
    const url = new URL(sourceUrl);
    return decodeURIComponent(url.pathname)
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[-_/]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return sourceUrl;
  }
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
        const response = await fetch(sourceUrl, {
          headers: {
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "es-ES,es;q=0.9,en;q=0.6",
            "User-Agent": "Mozilla/5.0 (compatible; NotCookedBot/1.0; +https://notcooked.vercel.app)",
          },
        });
        if (response.ok) {
          const html = await response.text();
          sourceText = `${sourceText}\n\n${buildSourceTextFromHtml(html)}`.trim();
        } else {
          console.error("import url status", response.status, sourceUrl);
        }
      } catch (error) {
        console.error("import url failed", error);
      }
    }

    if (!sourceText) {
      sourceText = `No se pudo descargar el contenido de la URL. Usa solo esta pista del titulo de la URL y devuelve una receta cocinable, marcando cantidades ambiguas con quantity=0 cuando no sean deducibles: ${slugHint(sourceUrl)}`;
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
