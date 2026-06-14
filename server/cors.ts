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

function configuredOrigins(): string[] {
  const values = [
    process.env.CORS_ALLOWED_ORIGINS,
    process.env.BACKEND_ALLOWED_ORIGINS,
    process.env.APP_URL,
    process.env.VITE_APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  ];

  const origins = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    for (const item of value.split(",")) {
      const origin = cleanOrigin(item);
      if (origin) origins.add(origin);
    }
  }

  if (origins.size === 0) {
    for (const origin of DEFAULT_ALLOWED_ORIGINS) origins.add(origin);
  }

  return Array.from(origins);
}

interface CorsRequest {
  method?: string;
  headers?: {
    origin?: string;
    Origin?: string;
  };
}

interface CorsResponse {
  setHeader(name: string, value: string): void;
  status(code: number): {
    end(): void;
    json(body: Record<string, unknown>): void;
  };
}

function requestOrigin(req: CorsRequest): string {
  const origin = req.headers?.origin ?? req.headers?.Origin ?? "";
  return typeof origin === "string" ? cleanOrigin(origin) : "";
}

export function isAllowedOrigin(origin: string): boolean {
  if (!origin) return true;
  const clean = cleanOrigin(origin);
  return configuredOrigins().includes(clean)
    || DEFAULT_ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(clean));
}

export function guardCors(req: CorsRequest, res: CorsResponse): boolean {
  const origin = requestOrigin(req);
  const allowed = isAllowedOrigin(origin);

  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type, stripe-signature");
  res.setHeader("Access-Control-Max-Age", "86400");

  if (origin && allowed) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  if (req.method === "OPTIONS") {
    res.status(allowed ? 204 : 403).end();
    return false;
  }

  if (!allowed) {
    res.status(403).json({
      error: "Origen no permitido.",
      origin,
      details: "Configura CORS_ALLOWED_ORIGINS o APP_URL en Vercel con este origen exacto.",
    });
    return false;
  }

  return true;
}
