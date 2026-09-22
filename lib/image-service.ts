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

const MODEL = process.env.AI_GATEWAY_IMAGE_MODEL || "black-forest-labs/FLUX.1-schnell";
const FALLBACK_MODEL = process.env.AI_GATEWAY_FALLBACK_IMAGE_MODEL || "stabilityai/stable-diffusion-xl-base-1.0";

const presets: Record<RecipeImageType, { width: number; height: number; instructions: string }> = {
  COVER: {
    width: 1024,
    height: 576,
    instructions: "professional food photography, studio lighting, 45-degree angle, elegant background bokeh, high resolution, appetizing plated dish, no text or logos",
  },
  STEP_REFERENCE: {
    width: 768,
    height: 768,
    instructions: "clear instructional kitchen photograph, close or medium view, focus on the ingredient or technical action, visible hands or utensil when useful, no text or logos",
  },
  ARASSAC_PICTOGRAM: {
    width: 512,
    height: 512,
    instructions: "clean ARASAAC-style pictogram for augmentative communication, pure white #FFFFFF background, thick black outlines, simple flat colors, one centered culinary action or object, no shadows, no 3D, no texture, no photorealism, no text",
  },
};

function gatewayModel(model: string, environment: AiGatewayEnvironment) {
  const apiKey = environment.getApiKey();
  return apiKey ? createGateway({ apiKey }).imageModel(model) : gateway.imageModel(model);
}

function imageUrlFromResult(result: { image?: { base64?: string; mediaType?: string } }): string {
  if (!result.image?.base64) return "";
  return `data:${result.image.mediaType || "image/png"};base64,${result.image.base64}`;
}

export async function generateRecipeImage({
  type,
  promptText,
  options = {},
}: {
  type: RecipeImageType;
  promptText: string;
  options?: ImageGenerationOptions;
}): Promise<GeneratedRecipeImage> {
  const environment = new AiGatewayEnvironment();
  environment.ensureAliases();
  environment.assertConfigured();
  const preset = presets[type];
  if (!preset) throw new Error("Tipo de imagen no válido.");
  const promptUsed = `${promptText.trim()}. ${preset.instructions}.`;
  const size = `${options.width ?? preset.width}x${options.height ?? preset.height}` as `${number}x${number}`;
  const models = [MODEL, FALLBACK_MODEL].filter((model, index, all) => model && all.indexOf(model) === index);
  let lastError: unknown;

  for (const model of models) {
    try {
      const result = await generateImage({
        model: gatewayModel(model, environment),
        prompt: promptUsed,
        n: 1,
        size,
        ...(options.seed === undefined ? {} : { seed: options.seed }),
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(options.timeoutMs ?? 45_000),
      });
      const imageUrl = imageUrlFromResult(result);
      if (!imageUrl) throw new Error("El Gateway no devolvió ninguna imagen.");
      return { success: true, imageUrl, provider: `vercel-ai-gateway:${model}`, promptUsed };
    } catch (error) {
      lastError = error;
      console.error("Image generation provider failed", { model, error: error instanceof Error ? error.message : error });
    }
  }

  throw lastError instanceof Error ? lastError : new Error("No se pudo generar la imagen.");
}
