import { sanitizeText } from "./inputSanitizer.js";

const INSTAGRAM_HOSTS = new Set(["instagram.com", "www.instagram.com"]);
const SHORTCODE = /^[A-Za-z0-9_-]{5,64}$/;

export class InstagramImportError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly httpStatus: number,
    public readonly retryable = false,
  ) {
    super(message);
    this.name = "InstagramImportError";
  }
}

export interface InstagramReelReference {
  originalUrl: string;
  canonicalUrl: string;
  externalId: string;
}

export interface InstagramPublicMetadata {
  title: string;
  author: string;
  authorUrl?: string;
  provider: "meta_oembed";
}

export function parseInstagramReelUrl(value: unknown): InstagramReelReference {
  const originalUrl = sanitizeText(value, 2048);
  if (!originalUrl) {
    throw new InstagramImportError("instagram_url_required", "Pega la URL pública del Reel de Instagram.", 400);
  }

  let url: URL;
  try {
    url = new URL(originalUrl);
  } catch {
    throw new InstagramImportError("instagram_url_invalid", "La URL del Reel no tiene un formato válido.", 400);
  }

  if (url.protocol !== "https:" || !INSTAGRAM_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password || url.port) {
    throw new InstagramImportError("instagram_host_not_allowed", "Solo se admiten URLs HTTPS de instagram.com.", 400);
  }

  const parts = url.pathname.split("/").filter(Boolean);
  const route = parts[0]?.toLowerCase();
  const externalId = parts[1] ?? "";
  if ((route !== "reel" && route !== "reels") || parts.length !== 2 || !SHORTCODE.test(externalId)) {
    throw new InstagramImportError(
      "instagram_reel_path_invalid",
      "Usa una URL pública con formato instagram.com/reel/<identificador>.",
      400,
    );
  }

  return {
    originalUrl,
    canonicalUrl: `https://www.instagram.com/reel/${externalId}/`,
    externalId,
  };
}

export interface InstagramMetadataProvider {
  read(reference: InstagramReelReference): Promise<InstagramPublicMetadata>;
}

export class MetaOEmbedInstagramProvider implements InstagramMetadataProvider {
  async read(reference: InstagramReelReference): Promise<InstagramPublicMetadata> {
    const accessToken = process.env.INSTAGRAM_OEMBED_ACCESS_TOKEN?.trim() ?? "";
    if (!accessToken) {
      throw new InstagramImportError(
        "instagram_provider_unconfigured",
        "La importación automática de Instagram aún no está configurada. Puedes introducir la receta manualmente.",
        503,
      );
    }

    const configuredVersion = process.env.INSTAGRAM_GRAPH_API_VERSION?.trim() || "v25.0";
    const apiVersion = /^v\d{1,2}\.\d$/.test(configuredVersion) ? configuredVersion : "v25.0";
    const endpoint = new URL(`https://graph.facebook.com/${apiVersion}/instagram_oembed`);
    endpoint.searchParams.set("url", reference.canonicalUrl);
    endpoint.searchParams.set("access_token", accessToken);
    endpoint.searchParams.set("omitscript", "true");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { Accept: "application/json" },
        redirect: "error",
        signal: controller.signal,
      });

      const raw = await response.text();
      if (raw.length > 256_000) {
        throw new InstagramImportError("instagram_response_too_large", "Meta devolvió una respuesta demasiado grande.", 502);
      }
      const body = raw ? JSON.parse(raw) as Record<string, unknown> : {};

      if (!response.ok) {
        const status = response.status === 400 || response.status === 404 ? 422 : 502;
        throw new InstagramImportError(
          "instagram_reel_unavailable",
          "El Reel es privado, se ha eliminado, no permite inserción o Meta no puede procesarlo.",
          status,
          response.status >= 500,
        );
      }

      return {
        title: sanitizeText(body.title, 8_000),
        author: sanitizeText(body.author_name, 160),
        authorUrl: this.safeAuthorUrl(body.author_url),
        provider: "meta_oembed",
      };
    } catch (error) {
      if (error instanceof InstagramImportError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new InstagramImportError("instagram_provider_timeout", "Meta ha tardado demasiado en responder. Inténtalo de nuevo.", 504, true);
      }
      throw new InstagramImportError("instagram_provider_failed", "No se pudo consultar Meta en este momento.", 502, true);
    } finally {
      clearTimeout(timeout);
    }
  }

  private safeAuthorUrl(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || !INSTAGRAM_HOSTS.has(url.hostname.toLowerCase())) return undefined;
      return url.href;
    } catch {
      return undefined;
    }
  }
}

