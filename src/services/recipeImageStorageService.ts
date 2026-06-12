import { supabase } from "@/integrations/supabase/client";

const RECIPE_IMAGE_BUCKET = "recipe-images";
const SIGNED_IMAGE_TTL_SECONDS = 60 * 60 * 24 * 30;

interface ParsedDataUrl {
  blob: Blob;
  extension: string;
}

class RecipeImageStorageService {
  async persist(imageUrl: string): Promise<string> {
    if (!imageUrl.startsWith("data:")) return imageUrl;

    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) return imageUrl;

    const parsed = this.parseDataUrl(imageUrl);
    if (!parsed) return imageUrl;

    const path = `${userId}/${crypto.randomUUID()}.${parsed.extension}`;
    const { error } = await supabase.storage
      .from(RECIPE_IMAGE_BUCKET)
      .upload(path, parsed.blob, {
        cacheControl: "31536000",
        contentType: parsed.blob.type,
        upsert: false,
      });

    if (error) {
      console.warn("No se pudo subir la imagen de la receta a Storage", error.message);
      return imageUrl;
    }

    const { data, error: signedUrlError } = await supabase.storage
      .from(RECIPE_IMAGE_BUCKET)
      .createSignedUrl(path, SIGNED_IMAGE_TTL_SECONDS);

    if (signedUrlError) {
      console.warn("No se pudo firmar la imagen privada de la receta", signedUrlError.message);
      return imageUrl;
    }

    return data.signedUrl || imageUrl;
  }

  private parseDataUrl(value: string): ParsedDataUrl | null {
    const match = value.match(/^data:([^;,]+);base64,(.+)$/);
    if (!match) return null;

    const mimeType = match[1];
    const base64 = match[2];
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return {
      blob: new Blob([bytes], { type: mimeType }),
      extension: this.extensionForMimeType(mimeType),
    };
  }

  private extensionForMimeType(mimeType: string): string {
    if (mimeType === "image/jpeg") return "jpg";
    if (mimeType === "image/webp") return "webp";
    return "png";
  }
}

export const recipeImageStorageService = new RecipeImageStorageService();
