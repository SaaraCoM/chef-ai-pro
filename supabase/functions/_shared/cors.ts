const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:8080",
  "https://notcookedai-c9gatbxz9-saaracoms-projects.vercel.app",
  "https://notcookedai-nqddsyoav-saaracoms-projects.vercel.app",
  "https://notcookedai.vercel.app",
];

const DEFAULT_ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/notcookedai-[a-z0-9-]+-saaracoms-projects\.vercel\.app$/i,
  /^https:\/\/notcookedai-[a-z0-9-]+\.vercel\.app$/i,
];

function cleanOrigin(value: string): string {
  return value.trim().replace(/\/$/, "");
}

function readConfiguredOrigins(): string[] {
  const configured = Deno.env.get("CORS_ALLOWED_ORIGIN")
    ?? Deno.env.get("CORS_ALLOWED_ORIGINS")
    ?? Deno.env.get("BACKEND_ALLOWED_ORIGINS")
    ?? Deno.env.get("APP_URL")
    ?? "";

  const origins = configured
    .split(",")
    .map(cleanOrigin)
    .filter(Boolean);

  return origins.length ? origins : DEFAULT_ALLOWED_ORIGINS;
}

function allowedOriginFor(req?: Request): string {
  const requestOrigin = cleanOrigin(req?.headers.get("origin") ?? "");
  const allowedOrigins = readConfiguredOrigins();

  if (!requestOrigin) return allowedOrigins[0];
  if (allowedOrigins.includes(requestOrigin)) return requestOrigin;
  if (DEFAULT_ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(requestOrigin))) return requestOrigin;

  return allowedOrigins[0];
}

export const corsHeaders = {
  "Access-Control-Allow-Origin": readConfiguredOrigins()[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};

export function corsHeadersFor(req: Request): Record<string, string> {
  return {
    ...corsHeaders,
    "Access-Control-Allow-Origin": allowedOriginFor(req),
  };
}
