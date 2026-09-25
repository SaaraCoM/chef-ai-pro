import { supabase } from "@/integrations/supabase/client";

const RECIPE_IMAGE_BUCKET = "recipe-images";
const SIGNED_IMAGE_TTL_SECONDS = 60 * 60 * 24 * 30;

interface ParsedDataUrl {
  blob: Blob;
  extension: string;
}

class RecipeImageStorageService {
  async persist(imageUrl: string): Promise<string> {
    if (!imageUrl) return imageUrl;

    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) {
      throw new Error("Debes iniciar sesión para guardar la portada en tu cuenta.");
    }

    const parsed = imageUrl.startsWith("data:")
      ? this.parseDataUrl(imageUrl)
      : await this.parseRemoteUrl(imageUrl);

    if (!parsed) {
      throw new Error("No se pudo preparar la imagen de la portada para guardarla en tu cuenta.");
    }

    const path = `${userId}/${userId}/${crypto.randomUUID()}.${parsed.extension}`;
    const { error } = await supabase.storage
      .from(RECIPE_IMAGE_BUCKET)
      .upload(path, parsed.blob, {
        cacheControl: "31536000",
        contentType: parsed.blob.type || "image/png",
        upsert: false,
      });

    if (error) {
      throw new Error(`No se pudo guardar la imagen de la portada en tu cuenta: ${error.message}`);
    }

    const { data, error: signedUrlError } = await supabase.storage
      .from(RECIPE_IMAGE_BUCKET)
      .createSignedUrl(path, SIGNED_IMAGE_TTL_SECONDS);

    if (signedUrlError) {
      throw new Error(`No se pudo crear la URL privada de la portada: ${signedUrlError.message}`);
    }

    return data.signedUrl || imageUrl;
  }

  private parseDataUrl(value: string): ParsedDataUrl | null {
    const match = value.match(/^data:([^;,]+);base64,(.+)$/);
    if (!match) return null;

    const mimeType = match[1];
    const base64 = match[2];
    const binary = typeof atob === "function" ? atob(base64) : window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return {
      blob: new Blob([bytes], { type: mimeType }),
      extension: this.extensionForMimeType(mimeType),
    };
  }

  private async parseRemoteUrl(value: string): Promise<ParsedDataUrl | null> {
    if (!/^https?:\/\//i.test(value)) return null;

    try {
      const response = await fetch(value);
      if (!response.ok) return null;

      const blob = await response.blob();
      const inferredMimeType = this.mimeTypeFromUrl(value);
      const mimeType = blob.type && blob.type.startsWith("image/") ? blob.type : inferredMimeType;
      if (!mimeType.startsWith("image/")) return null;

      const normalizedBlob = new Blob([blob], { type: mimeType });
      return {
        blob: normalizedBlob,
        extension: this.extensionForMimeType(mimeType),
      };
    } catch (error) {
      console.warn("No se pudo descargar la imagen remota para guardarla en el usuario", error);
      return null;
    }
  }

  private mimeTypeFromUrl(value: string): string {
    const normalized = value.split("?")[0].split("#")[0].toLowerCase();
    const extension = normalized.substring(normalized.lastIndexOf(".") + 1);
    if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
    if (extension === "png") return "image/png";
    if (extension === "webp") return "image/webp";
    return "image/png";
  }

  private extensionForMimeType(mimeType: string): string {
    if (mimeType === "image/jpeg") return "jpg";
    if (mimeType === "image/webp") return "webp";
    return "png";
  }
}

export const recipeImageStorageService = new RecipeImageStorageService();
