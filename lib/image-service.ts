import { ImageProviderError, imageProviderError } from "../server/imageProviderError.js";
import { createGateway, gateway, generateImage } from "ai";
import { AiGatewayEnvironment } from "../server/aiGatewayEnv.js";

export type RecipeImageType = "COVER" | "STEP_REFERENCE" | "ARASSAC_PICTOGRAM";

export interface ImageGenerationOptions {
  width?: number;
  height?: number;
  seed?: number;
  timeoutMs?: number;
}

export interface GeneratedRecipeImage {
  success: boolean;
  imageUrl: string;
  provider: string;
  promptUsed: string;
}

// Free Tier eligibility checked against Vercel's directory on 2026-10-16.
export const IMAGE_MODELS = ["bfl/flux-2-pro", "bfl/flux-2-flex"] as const;
export const PICTOGRAM_MODELS = ["bfl/flux-2-klein-4b", "bfl/flux-2-flex"] as const;

const presets: Record<RecipeImageType, { width: number; height: number; instructions: string }> = {
  COVER: {
    width: 1024,
    height: 576,
    instructions: "documentary food photograph of the finished recipe, natural daylight, realistic edible textures and proportions, simple everyday plating, faithfully preserve the specified ingredients and cooking method, no added garnish or side dishes, no illustration, no CGI, no text or logos",
  },
  STEP_REFERENCE: {
    width: 768,
    height: 768,
    instructions: "documentary instructional kitchen photograph of exactly the described action at this stage, natural daylight, physically plausible hands and utensils, accurate raw or cooked ingredient state, close view with the action clearly visible, do not show a finished dish unless the step is serving, no added ingredients, no collage, no CGI, no text or logos",
  },
  ARASSAC_PICTOGRAM: {
    width: 512,
    height: 512,
    instructions: "clear original pictogram for augmentative communication, pure white #FFFFFF background, thick black outlines, simple flat colors, one centered culinary action or object, no shadows, no 3D, no texture, no photorealism, no text",
  },
};



export async function generateRecipeImage({ type, promptText, options = {} }: {
  type: RecipeImageType; promptText: string; options?: ImageGenerationOptions;
}): Promise<GeneratedRecipeImage> {
  const preset = presets[type];
  if (!preset || !promptText.trim()) throw new Error("Prompt invalido");
  const environment = new AiGatewayEnvironment();
  const apiKey = environment.getApiKey().trim();
  if (!apiKey && !process.env.VERCEL_OIDC_TOKEN?.trim() && process.env.VERCEL !== "1") {
    throw new ImageProviderError("IMAGE_PROVIDER_AUTH", 503, false, "Configura AI_GATEWAY_API_KEY u OIDC de Vercel para generar im?genes.");
  }
  const provider = apiKey ? createGateway({ apiKey }) : gateway;
  const promptUsed = `${promptText.trim()}. ${preset.instructions}.`;
  const models = type === "ARASSAC_PICTOGRAM" ? PICTOGRAM_MODELS : IMAGE_MODELS;
  const deadline = Date.now() + Math.max(1, Math.min(options.timeoutMs ?? 50_000, 50_000));
  let failure: ImageProviderError | undefined;
  for (const [index, model] of models.entries()) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const result = await generateImage({
        model: provider.imageModel(model), prompt: promptUsed, n: 1,
        // Let the provider choose supported pixel dimensions; use its native ratio.
        aspectRatio: type === "COVER" ? "16:9" : "1:1",
        ...(options.seed === undefined ? {} : { seed: options.seed }),
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(Math.max(1, Math.floor(remaining / (models.length - index)))),
      });
      const image = result.image;
      if (!image || !/^image\/(png|jpeg|webp)$/.test(image.mediaType) || !image.base64)
        throw new Error("No image returned");
      return { success: true, imageUrl: `data:${image.mediaType};base64,${image.base64}`,
        provider: `vercel-ai-gateway:${model}`, promptUsed };
    } catch (error) {
      failure = imageProviderError(error);
      console.warn("Image generation failed", { model, code: failure.code, status: failure.status });
      // Changing models cannot fix credentials, credit balance or a shared throttle.
      if (!failure.retryable || failure.status === 429) throw failure;
    }
  }
  throw failure ?? new ImageProviderError("IMAGE_PROVIDER_TIMEOUT", 504, true, "La generaci?n ha tardado demasiado. Reint?ntalo.");
}
