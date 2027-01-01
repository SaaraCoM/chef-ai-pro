import { supabase } from "@/integrations/supabase/client";
import { apiUrl } from "@/core/env";

const MAX_IMAGE_BYTES = 4_000_000;
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

interface ParsedDataUrl {
  blob: Blob;
  mimeType: string;
}

class RecipeImageStorageService {
  async persist(imageUrl: string): Promise<string> {
    if (!imageUrl.startsWith("data:")) return imageUrl;

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return imageUrl;

    const parsed = this.parseDataUrl(imageUrl);
    if (!parsed) return imageUrl;

    try {
      const response = await fetch(apiUrl("/api/upload-recipe-image"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": parsed.mimeType,
        },
        body: parsed.blob,
      });

      if (!response.ok) {
        console.warn("No se pudo subir la imagen de la receta a Vercel Blob", response.status);
        return imageUrl;
      }

      const data = await response.json().catch(() => null);
      const uploadedUrl = typeof data?.url === "string" ? data.url : "";
      if (!uploadedUrl.startsWith("https://") && !uploadedUrl.startsWith("http://")) {
        console.warn("Respuesta invalida al subir la imagen de la receta a Vercel Blob");
        return imageUrl;
      }

      return uploadedUrl;
    } catch (error) {
      console.warn("No se pudo subir la imagen de la receta a Vercel Blob", error);
      return imageUrl;
    }
  }

  private parseDataUrl(value: string): ParsedDataUrl | null {
    const match = value.match(/^data:([^;,]+);base64,(.+)$/);
    if (!match) return null;

    const mimeType = match[1].trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) return null;

    try {
      const binary = window.atob(match[2]);
      if (binary.length === 0 || binary.length > MAX_IMAGE_BYTES) return null;

      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }

      return {
        blob: new Blob([bytes], { type: mimeType }),
        mimeType,
      };
    } catch {
      return null;
    }
  }
}

export const recipeImageStorageService = new RecipeImageStorageService();
