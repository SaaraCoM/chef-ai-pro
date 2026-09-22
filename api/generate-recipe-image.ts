import { guardCors } from "../server/cors.js";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "../server/supabaseEnv.js";
import { assertUserRateLimit, retryAfterForRateLimit, sourceForRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { sanitizeText } from "../server/inputSanitizer.js";
import { generateRecipeImage, type ImageGenerationOptions, type RecipeImageType } from "../lib/image-service.js";

interface ImageRequestBody {
  prompt?: string;
  type?: RecipeImageType;
  description?: string;
  parameters?: ImageGenerationOptions;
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
  validate(body: ImageRequestBody): { type: RecipeImageType; description: string; parameters: ImageGenerationOptions } {
    const description = sanitizeText(body.description || body.prompt, 1200);
    const type = body.type ?? "STEP_REFERENCE";
    if (!description || description.length > 2000 || !["COVER", "STEP_REFERENCE", "ARASSAC_PICTOGRAM"].includes(type)) {
      throw new Error("Prompt invalido");
    }
    return { type, description, parameters: body.parameters ?? {} };
  }
}

class SupabaseImageGuard {
  getAuthHeader(req: any): string {
    const header = req.headers.authorization || req.headers.Authorization || "";
    return typeof header === "string" ? header : "";
  }

  async assertAuthenticatedUser(authHeader: string): Promise<string> {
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

    return data.user.id;
  }
}

class GenerateRecipeImageHandler {
  private readonly reader = new ImageRequestReader();
  private readonly validator = new ImagePromptValidator();
  private readonly guard = new SupabaseImageGuard();
  async handle(req: any, res: any): Promise<void> {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Metodo no permitido" });
      return;
    }

    try {
      const imageRequest = this.validator.validate(this.reader.read(req));
      const userId = await this.guard.assertAuthenticatedUser(this.guard.getAuthHeader(req));
      await assertUserRateLimit(userId, "api:generate-recipe-image");
      const result = await generateRecipeImage({
        type: imageRequest.type,
        promptText: imageRequest.description,
        options: imageRequest.parameters,
      });
      res.status(200).json({ ...result, imageUrl: result.imageUrl });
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

export default async function generateRecipeImageEndpoint(req: any, res: any) {
  if (!guardCors(req, res)) return;
  await handler.handle(req, res);
}
