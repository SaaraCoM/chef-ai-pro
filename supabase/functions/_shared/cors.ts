const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:8080",
  "https://notcookedai-c9gatbxz9-saaracoms-projects.vercel.app",
  "https://notcookedai-nqddsyoav-saaracoms-projects.vercel.app",
  "https://notcookedai.vercel.app",
];

function cleanOrigin(value: string): string {
  return value.trim().replace(/\/$/, "");
}

function readAllowedOrigin(): string {
  const configured = Deno.env.get("CORS_ALLOWED_ORIGIN")
    ?? Deno.env.get("CORS_ALLOWED_ORIGINS")
    ?? Deno.env.get("BACKEND_ALLOWED_ORIGINS")
    ?? Deno.env.get("APP_URL")
    ?? "";

  const firstConfigured = configured.split(",").map(cleanOrigin).find(Boolean);
  return firstConfigured ?? DEFAULT_ALLOWED_ORIGINS[0];
}

export const corsHeaders = {
  "Access-Control-Allow-Origin": readAllowedOrigin(),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};
