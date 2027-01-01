import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { put } from "@vercel/blob";
import { handleCors } from "./_cors.js";
import { getSupabasePublicKey, getSupabaseUrl } from "./_supabaseEnv.js";

const MAX_IMAGE_BYTES = 4_000_000;
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extensionForMimeType(mimeType: string): string {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

function normalizeMimeType(req: any): string {
  const raw = req.headers?.["content-type"] ?? req.headers?.["Content-Type"] ?? "";
  if (typeof raw !== "string") return "";
  return raw.split(";")[0].trim().toLowerCase();
}

function getBearerHeader(req: any): string {
  const header = req.headers?.authorization ?? req.headers?.Authorization ?? "";
  if (typeof header !== "string") return "";
  const trimmed = header.trim();
  return /^Bearer\s+.+/i.test(trimmed) ? trimmed : "";
}

function matchesImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return buffer.length >= pngSignature.length
      && pngSignature.every((byte, index) => buffer[index] === byte);
  }
  if (mimeType === "image/webp") {
    return buffer.length >= 12
      && buffer.toString("ascii", 0, 4) === "RIFF"
      && buffer.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

class PayloadTooLargeError extends Error {
  constructor() {
    super("Imagen demasiado grande");
  }
}

async function readBinaryBody(req: any): Promise<Buffer> {
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > MAX_IMAGE_BYTES) throw new PayloadTooLargeError();
    return req.body;
  }
  if (req.body instanceof Uint8Array) {
    if (req.body.byteLength > MAX_IMAGE_BYTES) throw new PayloadTooLargeError();
    return Buffer.from(req.body);
  }

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += part.length;
    if (total > MAX_IMAGE_BYTES) throw new PayloadTooLargeError();
    chunks.push(part);
  }

  return Buffer.concat(chunks, total);
}

async function resolveAuthenticatedUserId(authHeader: string): Promise<string | null> {
  const supabaseUrl = getSupabaseUrl();
  const supabaseKey = getSupabasePublicKey();
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("missing_supabase_config");
  }

  const userClient = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });

  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user || !UUID_PATTERN.test(data.user.id)) {
    return null;
  }
  return data.user.id;
}

export default async function uploadRecipeImage(req: any, res: any): Promise<void> {
  if (handleCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  const authHeader = getBearerHeader(req);
  if (!authHeader) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const mimeType = normalizeMimeType(req);
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    res.status(415).json({ error: "Formato de imagen no soportado" });
    return;
  }

  const contentLength = Number(req.headers?.["content-length"] ?? req.headers?.["Content-Length"] ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
    res.status(413).json({ error: "Imagen demasiado grande" });
    return;
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    res.status(503).json({ error: "Almacenamiento de imagenes no configurado" });
    return;
  }

  try {
    const userId = await resolveAuthenticatedUserId(authHeader);
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const buffer = await readBinaryBody(req);
    if (buffer.length === 0) {
      res.status(400).json({ error: "Imagen vacia" });
      return;
    }

    if (!matchesImageMagicBytes(buffer, mimeType)) {
      res.status(415).json({ error: "El contenido no coincide con el tipo de imagen" });
      return;
    }

    const pathname = `recipe-images/${userId}/${randomUUID()}.${extensionForMimeType(mimeType)}`;
    const blob = await put(pathname, buffer, {
      access: "public",
      contentType: mimeType,
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    });

    res.status(200).json({ url: blob.url });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      res.status(413).json({ error: error.message });
      return;
    }
    console.error("upload-recipe-image error", error);
    res.status(500).json({ error: "No se pudo subir la imagen" });
  }
}