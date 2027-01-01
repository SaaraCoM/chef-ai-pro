import { createClient } from "@supabase/supabase-js";
import { handleCors } from "./_cors.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "./_supabaseEnv.js";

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
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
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

  async assertPremiumUser(authHeader: string): Promise<void> {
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
      .select("plan, is_creator")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!(profile?.is_creator === true || profile?.plan === "premium")) {
      throw new Error("La generacion de imagenes es Premium.");
    }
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
  private readonly provider = new GeminiImageProvider();

  async handle(req: any, res: any): Promise<void> {
    if (req.method !== "POST") {
      res.status(405).json({ error: "Metodo no permitido" });
      return;
    }

    try {
      const prompt = this.validator.validate(this.reader.read(req));
      await this.guard.assertPremiumUser(this.guard.getAuthHeader(req));
      const imageUrl = await this.provider.generate(prompt);
      res.status(200).json({ imageUrl });
    } catch (error) {
      const status = this.statusFor(error);
      res.status(status).json({ error: error instanceof Error ? error.message : "Error interno del servidor" });
    }
  }

  private statusFor(error: unknown): number {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("unauthorized")) return 401;
    if (message.includes("premium")) return 403;
    if (message.includes("prompt invalido")) return 400;
    if (message.includes("demasiadas solicitudes")) return 429;
    if (message.includes("provider status") || message.includes("no image returned")) return 502;
    return 500;
  }
}

const handler = new GenerateRecipeImageHandler();

export default async function generateRecipeImage(req: any, res: any) {
  if (handleCors(req, res)) return;
  await handler.handle(req, res);
}
