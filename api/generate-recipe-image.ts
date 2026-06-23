import { guardCors } from "../server/cors.js";
import { createGateway, gateway, generateImage } from "ai";
import { createClient } from "@supabase/supabase-js";
import { AiGatewayEnvironment } from "../server/aiGatewayEnv.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "../server/supabaseEnv.js";
import { assertUserRateLimit, retryAfterForRateLimit, sourceForRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizeText } from "../server/inputSanitizer.js";
import { hasPremiumEntitlement } from "../server/entitlements.js";

interface ImageRequestBody {
  prompt?: string;
}

class ImageRequestReader {
  read(req: any): ImageRequestBody {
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
}

class ImagePromptValidator {
  validate(body: ImageRequestBody): string {
    const prompt = sanitizeText(body.prompt, 1200);
    if (!prompt || prompt.length > 2000) {
      throw new Error("Prompt invalido");
    }
    return prompt;
  }
}

class SupabaseImageGuard {
  getAuthHeader(req: any): string {
    const header = req.headers.authorization || req.headers.Authorization || "";
    return typeof header === "string" ? header : "";
  }

  async assertPremiumUser(authHeader: string): Promise<string> {
    if (!authHeader) throw new Error("Unauthorized");

    const userClient = createClient(
      getSupabaseUrl(),
      getSupabasePublicKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data, error } = await userClient.auth.getUser();
    if (error || !data.user) throw new Error("Unauthorized");

    const serviceRoleKey = getSupabaseServiceRoleKey();
    if (!serviceRoleKey) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY en Vercel.");

    const admin = createClient(getSupabaseUrl(), serviceRoleKey);
    const { data: profile } = await admin
      .from("profiles")
      .select("plan, is_creator, subscription_status, premium_expires_at")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!hasPremiumEntitlement(profile)) {
      throw new Error("La generacion de imagenes es Premium.");
    }
    return data.user.id;
  }
}

class AiGatewayImageProvider {
  private readonly gatewayEnv = new AiGatewayEnvironment();

  async generate(prompt: string): Promise<string> {
    this.gatewayEnv.ensureAliases();
    this.gatewayEnv.assertConfigured();
    this.gatewayEnv.warnIfLocalGatewayEnvIsMissing();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 22000);

    try {
      const result = await generateImage({
        model: this.getImageModel(),
        prompt,
        n: 1,
        size: "1024x1024",
        maxRetries: 0,
        abortSignal: controller.signal,
      });

      if (!result.image?.base64) throw new Error("No image returned");
      return `data:${result.image.mediaType || "image/png"};base64,${result.image.base64}`;
    } finally {
      clearTimeout(timeout);
    }
  }

  private getModel(): string {
    return process.env.AI_GATEWAY_IMAGE_MODEL
      || process.env.DEEPSEEK_IMAGE_MODEL
      || "recraft/recraft-v4.1-utility";
  }

  private getImageModel() {
    const model = this.getModel();
    const apiKey = this.gatewayEnv.getApiKey();
    if (apiKey) return createGateway({ apiKey }).imageModel(model);
    return gateway.imageModel(model);
  }
}

class GeminiImageProvider {
  async generate(prompt: string): Promise<string> {
    const apiKey = this.getApiKey();
    if (!apiKey) throw new Error("Falta GEMINI_API_KEY en Vercel.");

    const model = "gemini-2.5-flash-image";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
        }),
      });

      if (response.status === 429) throw new Error("Demasiadas solicitudes, espera un momento.");
      if (!response.ok) {
        const details = await response.text().catch(() => "");
        console.error("Gemini image provider error", {
          status: response.status,
          details: details.slice(0, 1000),
        });
        throw new Error(`Provider status ${response.status}`);
      }

      const data = await response.json();
      const imageUrl = this.extractImageUrl(data);
      if (!imageUrl) throw new Error("No image returned");
      return imageUrl;
    } finally {
      clearTimeout(timeout);
    }
  }

  private getApiKey(): string {
    return process.env.GEMINI_API_KEY
      || process.env.GOOGLE_API_KEY
      || process.env.GOOGLE_GENERATIVE_AI_API_KEY
      || "";
  }

  private extractImageUrl(data: any): string {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return "";

    for (const part of parts) {
      const inline = part?.inlineData ?? part?.inline_data;
      if (inline?.data) {
        const mime = inline.mimeType ?? inline.mime_type ?? "image/png";
        return `data:${mime};base64,${inline.data}`;
      }
    }

    return "";
  }
}

class GenerateRecipeImageHandler {
  private readonly reader = new ImageRequestReader();
  private readonly validator = new ImagePromptValidator();
  private readonly guard = new SupabaseImageGuard();
  private readonly provider = new AiGatewayImageProvider();
  private readonly geminiFallback = new GeminiImageProvider();

  async handle(req: any, res: any): Promise<void> {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Metodo no permitido" });
      return;
    }

    try {
      const prompt = this.validator.validate(this.reader.read(req));
      const userId = await this.guard.assertPremiumUser(this.guard.getAuthHeader(req));
      await assertUserRateLimit(userId, "api:generate-recipe-image");
      const imageUrl = await this.generateImage(prompt);
      res.status(200).json({ imageUrl });
    } catch (error) {
      const status = this.statusFor(error);
      const retryAfterSeconds = this.retryAfterSeconds(status, error);
      if (retryAfterSeconds) res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(status).json({
        ok: false,
        success: false,
        error: {
          code: this.errorCode(status, error),
          message: error instanceof Error ? error.message : "Error interno del servidor",
          user_message: this.userMessage(status, error),
          retryable: this.isRetryableStatus(status),
          retry_after_seconds: retryAfterSeconds,
          source: this.errorSource(status, error),
        },
      });
    }
  }

  private async generateImage(prompt: string): Promise<string> {
    try {
      return await this.provider.generate(prompt);
    } catch (error) {
      console.error("AI Gateway image provider failed; using Gemini image fallback", {
        error: error instanceof Error ? error.message : error,
      });
      return this.geminiFallback.generate(prompt);
    }
  }

  private statusFor(error: unknown): number {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) return rateLimitStatus;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("unauthorized")) return 401;
    if (message.includes("premium")) return 403;
    if (message.includes("prompt invalido")) return 400;
    if (this.isProviderRateLimitMessage(message)) return 429;
    if (message.includes("demasiadas solicitudes")) return 429;
    if (message.includes("ai gateway")) return 502;
    if (message.includes("provider status") || message.includes("no image returned")) return 502;
    return 500;
  }

  private errorCode(status: number, error: unknown): string {
    if (sourceForRateLimit(error)) return "RATE_LIMIT_EXCEEDED";
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (this.isProviderRateLimitMessage(message) || message.includes("demasiadas solicitudes")) return "AI_PROVIDER_RATE_LIMITED";
    if (status === 401) return "AUTH_REQUIRED";
    if (status === 403) return "PREMIUM_REQUIRED";
    if (status === 400) return "INVALID_REQUEST";
    if (status === 429) return "RATE_LIMITED";
    return status >= 500 ? "IMAGE_GENERATION_FAILED" : "REQUEST_FAILED";
  }

  private userMessage(status: number, error: unknown): string {
    if (sourceForRateLimit(error)) {
      return "Hay demasiadas solicitudes en este momento. Espera unos segundos y vuelve a intentarlo.";
    }
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (this.isProviderRateLimitMessage(message) || message.includes("demasiadas solicitudes")) {
      return "El proveedor de imagenes ha limitado temporalmente las solicitudes. Intentalo de nuevo mas tarde.";
    }
    if (status === 403) return "La generacion de imagenes es Premium.";
    return error instanceof Error ? error.message : "No se pudo generar la imagen.";
  }

  private retryAfterSeconds(status: number, error: unknown): number | null {
    const appRetryAfter = retryAfterForRateLimit(error);
    if (appRetryAfter) return appRetryAfter;
    if (status === 429) return 60;
    return null;
  }

  private errorSource(status: number, error: unknown): string {
    const rateLimitSource = sourceForRateLimit(error);
    if (rateLimitSource) return rateLimitSource;
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (status === 429 && (this.isProviderRateLimitMessage(message) || message.includes("demasiadas solicitudes"))) return "ai_provider";
    if (status === 429) return "app";
    return "server";
  }

  private isRetryableStatus(status: number): boolean {
    return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
  }

  private isProviderRateLimitMessage(message: string): boolean {
    return message.includes("rate-limited")
      || message.includes("rate limited")
      || message.includes("rate limit exceeded")
      || message.includes("free tier")
      || message.includes("paid credits")
      || message.includes("top-up")
      || message.includes("quota")
      || message.includes("too many requests")
      || message.includes("429");
  }
}

const handler = new GenerateRecipeImageHandler();

export default async function generateRecipeImage(req: any, res: any) {
  if (!guardCors(req, res)) return;
  await handler.handle(req, res);
}
