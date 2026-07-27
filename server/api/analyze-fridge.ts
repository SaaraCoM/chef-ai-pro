import { createClient } from "@supabase/supabase-js";
import { guardCors } from "../cors.js";
import { getSupabasePublicKey, getSupabaseUrl } from "../supabaseEnv.js";
import { assertUserRateLimit, retryAfterForRateLimit, statusForRateLimit } from "../rateLimit.js";
import type { ApiRequestLike, ApiResponseLike } from "./httpTypes.js";

type JsonRecord = Record<string, unknown>;
type SupportedUnit = "g" | "kg" | "ml" | "l" | "unit";

interface ParsedImage {
  mimeType: string;
  data: string;
}

function jsonBody(req: ApiRequestLike): JsonRecord {
  if (!req.body) return {};
  if (typeof req.body === "object" && !Array.isArray(req.body)) return req.body as JsonRecord;
  if (typeof req.body !== "string") return {};
  try {
    const parsed = JSON.parse(req.body);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function parseImage(value: unknown): ParsedImage | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^data:(image\/(?:png|jpe?g|webp));base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const data = match[2].replace(/\s/g, "");
  if (!data || data.length > 6_000_000) return null;
  return { mimeType: match[1].toLowerCase(), data };
}

function parseModelJson(value: string): JsonRecord {
  const clean = value.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const parsed = JSON.parse(clean);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("La IA devolvió un formato inválido.");
  return parsed as JsonRecord;
}

function cleanName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function cleanUnit(value: unknown): SupportedUnit {
  const unit = typeof value === "string" ? value.toLowerCase().trim() : "";
  return unit === "g" || unit === "kg" || unit === "ml" || unit === "l" || unit === "unit" ? unit : "unit";
}

function cleanItems(value: unknown) {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const items = [];
  for (const candidate of value.slice(0, 40)) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) continue;
    const row = candidate as JsonRecord;
    const name = cleanName(row.name);
    const quantityValue = Number(row.quantity);
    const quantity = Number.isFinite(quantityValue) && quantityValue > 0
      ? Math.min(1_000_000, Math.round(quantityValue * 1000) / 1000)
      : 1;
    const unit = cleanUnit(row.unit);
    const confidenceValue = Number(row.confidence);
    const confidence = Number.isFinite(confidenceValue)
      ? Math.max(0, Math.min(1, confidenceValue))
      : null;
    const key = `${name.toLowerCase()}|${unit}`;
    if (!name || seen.has(key)) continue;
    seen.add(key);
    items.push({ name, quantity, unit, confidence });
  }
  return items;
}

async function requireUser(req: ApiRequestLike): Promise<string> {
  const authHeader = req.headers.authorization || req.headers.Authorization || "";
  if (!authHeader || !getSupabaseUrl() || !getSupabasePublicKey()) throw new Error("Unauthorized");
  const token = String(authHeader).replace(/^Bearer\s+/i, "").trim();
  const client = createClient(getSupabaseUrl(), getSupabasePublicKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new Error("Unauthorized");
  return data.user.id;
}

async function analyzeWithGemini(image: ParsedImage, language: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("El análisis visual no está configurado en el servidor.");
  const model = process.env.GEMINI_FRIDGE_MODEL || process.env.GEMINI_IMPORT_MODEL || "gemini-2.5-flash";
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 24_000);

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: "Eres un analizador de inventario doméstico. Identifica únicamente alimentos visibles con suficiente confianza. No identifiques personas, marcas, datos privados ni objetos no alimentarios. Devuelve solo JSON válido.",
          }],
        },
        contents: [{
          role: "user",
          parts: [
            {
              text: `Analiza esta foto del interior de una nevera. Devuelve nombres en ${language === "es" ? "español" : "inglés"}. Estima cantidades visibles de forma prudente. Usa exclusivamente estas unidades canónicas: g, kg, ml, l, unit. Para huevos, frutas, verduras o envases contables usa unit. Si no puedes estimar una cantidad usa 1 unit. No inventes alimentos tapados o irreconocibles.

JSON exacto:
{"items":[{"name":"Leche","quantity":1,"unit":"unit","confidence":0.9}],"warnings":["Las cantidades son estimadas; revísalas antes de guardar."]}`,
            },
            { inline_data: { mime_type: image.mimeType, data: image.data } },
          ],
        }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
          maxOutputTokens: 2048,
        },
      }),
    });
    if (!response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      const error = new Error(retryable
        ? "El analizador visual está ocupado. Inténtalo de nuevo en unos segundos."
        : "El proveedor visual no pudo procesar la imagen.");
      (error as Error & { retryable?: boolean }).retryable = retryable;
      throw error;
    }
    const data = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const content = data?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("") ?? "";
    const parsed = parseModelJson(content);
    const items = cleanItems(parsed.items);
    if (items.length === 0) throw new Error("No se detectaron alimentos con suficiente claridad. Prueba con más luz o añade los ingredientes manualmente.");
    const warnings = Array.isArray(parsed.warnings)
      ? parsed.warnings.filter((item): item is string => typeof item === "string").slice(0, 3)
      : [];
    return {
      items,
      warnings: warnings.length > 0 ? warnings : ["Las cantidades son estimadas; revísalas antes de guardar."],
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("El análisis ha tardado demasiado. Reduce la imagen o inténtalo de nuevo.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req: ApiRequestLike, res: ApiResponseLike) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Método no permitido.", retryable: false } });
    return;
  }

  try {
    const userId = await requireUser(req);
    await assertUserRateLimit(userId, "api:analyze-fridge");
    const body = jsonBody(req);
    const image = parseImage(body.imageDataUrl);
    if (!image) {
      res.status(400).json({
        error: { code: "INVALID_IMAGE", message: "Usa una imagen JPG, PNG o WebP válida y de menos de 4,5 MB.", retryable: false },
      });
      return;
    }
    const result = await analyzeWithGemini(image, body.language === "es" ? "es" : "en");
    res.status(200).json(result);
  } catch (error) {
    const rateStatus = statusForRateLimit(error);
    if (rateStatus) {
      const retryAfter = retryAfterForRateLimit(error);
      if (retryAfter) res.setHeader("Retry-After", String(retryAfter));
      res.status(rateStatus).json({
        error: { code: "RATE_LIMITED", message: error instanceof Error ? error.message : "Demasiadas peticiones.", retryable: true },
      });
      return;
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Inicia sesión para analizar tu nevera.", retryable: false } });
      return;
    }
    const retryable = (error as Error & { retryable?: boolean })?.retryable ?? true;
    res.status(retryable ? 503 : 502).json({
      error: {
        code: retryable ? "VISION_UNAVAILABLE" : "VISION_INVALID_RESPONSE",
        message: error instanceof Error ? error.message : "No se pudo analizar la nevera.",
        retryable,
      },
    });
  }
}
