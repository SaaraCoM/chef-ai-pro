import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicKey, getSupabaseUrl } from "./_supabaseEnv.js";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface AdjustRequestBody {
  recipe?: unknown;
  message?: string;
  history?: ChatTurn[];
}

function getGeminiApiKey(): string {
  return process.env.GEMINI_API_KEY
    || process.env.GOOGLE_API_KEY
    || process.env.GOOGLE_GENERATIVE_AI_API_KEY
    || "";
}

function parseBody(req: any): AdjustRequestBody {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-8)
    .filter((item): item is ChatTurn =>
      Boolean(item)
      && typeof item === "object"
      && ((item as ChatTurn).role === "user" || (item as ChatTurn).role === "assistant")
      && typeof (item as ChatTurn).content === "string"
      && (item as ChatTurn).content.trim().length > 0,
    )
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 600),
    }));
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end <= start) return null;
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
}

async function assertAuthenticated(req: any): Promise<boolean> {
  const header = req.headers?.authorization ?? req.headers?.Authorization ?? "";
  if (typeof header !== "string" || !header.trim()) return false;
  const supabaseUrl = getSupabaseUrl();
  const supabaseKey = getSupabasePublicKey();
  if (!supabaseUrl || !supabaseKey) return false;

  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: header.trim() } },
  });
  const { data, error } = await client.auth.getUser();
  return !error && Boolean(data.user);
}

export default async function adjustRecipe(req: any, res: any): Promise<void> {
  const origin = typeof req.headers?.origin === "string" ? req.headers.origin : "";
  if (origin === "https://localhost" || origin === "http://localhost" || origin.endsWith(".vercel.app")) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    const authorized = await assertAuthenticated(req);
    if (!authorized) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const body = parseBody(req);
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 800) {
      res.status(400).json({ error: "Mensaje invalido (1-800 caracteres)" });
      return;
    }

    if (!body.recipe || typeof body.recipe !== "object" || Array.isArray(body.recipe)) {
      res.status(400).json({ error: "Receta invalida" });
      return;
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({ error: "Servicio de IA no configurado" });
      return;
    }

    const history = sanitizeHistory(body.history);
    const systemPrompt = [
      "Eres un chef profesional ayudando en vivo al usuario mientras cocina o revisa su receta.",
      "El usuario te indica un problema o ajuste (por ejemplo: muy ácido, muy salado, sobra cantidad, falta un ingrediente, menos picante, hacerlo sin gluten, textura muy líquida, etc.).",
      "Devuelve EXCLUSIVAMENTE un objeto JSON válido con esta estructura exacta:",
      '{ "reply": "Explicación breve, práctica y cercana en español de cómo arreglarlo ahora mismo y qué cambiaste.", "updatedRecipe": { ...la receta completa actualizada conservando todos los campos existentes (title, summary, assumptions, kcal, servings, ingredients, tools, steps, keyPoints, variations)... } }',
      "Conserva imageUrl, id y campos no afectados intactos. Ajusta cantidades numéricas, ingredientes y pasos de forma coherente.",
    ].join("\n");

    const contents = [
      {
        role: "user",
        parts: [{ text: `RECETA ACTUAL:\n${JSON.stringify(body.recipe).slice(0, 18000)}` }],
      },
      ...history.map((turn) => ({
        role: turn.role === "assistant" ? "model" : "user",
        parts: [{ text: turn.content }],
      })),
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    const model = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        }),
      });

      if (response.status === 429) {
        res.status(429).json({ error: "Demasiadas solicitudes, espera un momento." });
        return;
      }
      if (!response.ok) {
        res.status(502).json({ error: "No se pudo consultar al chef IA" });
        return;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      const parsed = typeof rawText === "string" ? extractJsonObject(rawText) : null;
      if (!parsed || typeof parsed.reply !== "string") {
        res.status(502).json({ error: "Respuesta invalida del chef IA" });
        return;
      }

      res.status(200).json({
        reply: parsed.reply,
        updatedRecipe: parsed.updatedRecipe && typeof parsed.updatedRecipe === "object"
          ? parsed.updatedRecipe
          : null,
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    console.error("adjust-recipe error", error);
    res.status(500).json({ error: "No se pudo ajustar la receta" });
  }
}
