import { InstagramImportError, type InstagramReelReference } from "./instagramReel.js";

const MAX_PAGE_BYTES = 1_000_000;
const MAX_VIDEO_BYTES = 12_000_000;
const VIDEO_MIME_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/3gpp", "video/mpeg"]);

export interface InstagramReelMedia {
  data: string;
  mimeType: string;
}

function decodeHtml(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/").replace(/&quot;/g, "\"").trim();
}

function attribute(tag: string, name: string): string {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return decodeHtml(match?.[1] ?? "");
}

export function videoUrlFromInstagramHtml(html: string): string {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const property = attribute(tag, "property") || attribute(tag, "name");
    if (!["og:video", "og:video:url", "og:video:secure_url"].includes(property.toLowerCase())) continue;
    const content = attribute(tag, "content");
    if (content) return content;
  }
  return "";
}

export function isAllowedInstagramMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowedHost = host === "instagram.com"
      || host === "www.instagram.com"
      || host === "cdninstagram.com"
      || host.endsWith(".cdninstagram.com")
      || host === "fbcdn.net"
      || host.endsWith(".fbcdn.net");
    return url.protocol === "https:" && allowedHost && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

async function readBytes(response: Response, limit: number): Promise<Uint8Array> {
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new InstagramImportError("instagram_video_too_large", "El vídeo del Reel supera el límite seguro de análisis.", 422);
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

async function fetchBytesWithTimeout(url: string, timeoutMs: number, headers: Record<string, string>, limit: number): Promise<{ response: Response; bytes: Uint8Array }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers, redirect: "follow", signal: controller.signal });
    const bytes = response.ok ? await readBytes(response, limit) : new Uint8Array();
    return { response, bytes };
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

export class InstagramPublicVideoProvider {
  async read(reference: InstagramReelReference): Promise<InstagramReelMedia | null> {
    const headers = {
      Accept: "text/html,application/xhtml+xml",
      "User-Agent": "Mozilla/5.0 (compatible; NotCookedRecipeImporter/1.0)",
    };
    let pageResult: { response: Response; bytes: Uint8Array };
    try {
      pageResult = await fetchBytesWithTimeout(reference.canonicalUrl, 5_000, headers, MAX_PAGE_BYTES);
    } catch {
      return null;
    }
    if (!pageResult.response.ok) return null;
    const videoUrl = videoUrlFromInstagramHtml(new TextDecoder().decode(pageResult.bytes));
    if (!videoUrl || !isAllowedInstagramMediaUrl(videoUrl)) return null;

    let videoResult: { response: Response; bytes: Uint8Array };
    try {
      videoResult = await fetchBytesWithTimeout(videoUrl, 10_000, { Accept: "video/*", "User-Agent": headers["User-Agent"] }, MAX_VIDEO_BYTES);
    } catch {
      return null;
    }
    const video = videoResult.response;
    if (!video.ok || !isAllowedInstagramMediaUrl(video.url || videoUrl)) return null;
    const mimeType = (video.headers.get("content-type") ?? "").split(";", 1)[0].toLowerCase();
    if (!VIDEO_MIME_TYPES.has(mimeType)) return null;
    const declaredLength = Number(video.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_VIDEO_BYTES) {
      throw new InstagramImportError("instagram_video_too_large", "El vídeo del Reel supera el límite seguro de análisis.", 422);
    }
    const bytes = videoResult.bytes;
    if (bytes.byteLength === 0) return null;
    return { data: Buffer.from(bytes).toString("base64"), mimeType };
  }
}
