const STATIC_ALLOWED_ORIGINS = new Set([
  "https://notcooked.asociacioniacus.es",
  "https://notcookedai.vercel.app",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
]);

function getAllowedOrigins(): Set<string> {
  const allowed = new Set(STATIC_ALLOWED_ORIGINS);
  const raw = process.env.CORS_ALLOWED_ORIGINS || "";
  for (const part of raw.split(",")) {
    const clean = part.trim().replace(/\/$/, "");
    if (clean) allowed.add(clean);
  }
  return allowed;
}

const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function handleCors(req: any, res: any): boolean {
  const origin = typeof req.headers?.origin === "string"
    ? req.headers.origin.trim().replace(/\/$/, "")
    : "";

  if (
    origin
    && (
      getAllowedOrigins().has(origin)
      || LOCALHOST_ORIGIN.test(origin)
      || origin.endsWith(".vercel.app")
    )
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
    res.setHeader("Access-Control-Max-Age", "86400");
    res.setHeader("Vary", "Origin");
  }

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}
