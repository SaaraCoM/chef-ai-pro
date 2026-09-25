 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";

const RECIPE_IMAGE_BUCKET = "recipe-images";
const SIGNED_IMAGE_TTL_SECONDS = 60 * 60 * 24 * 30;






class RecipeImageStorageService {
  async persist(imageUrl) {
    if (!imageUrl) return imageUrl;

    const { data: sessionData } = await supabase.auth.getSession();
    const userId = _optionalChain([sessionData, 'access', _ => _.session, 'optionalAccess', _2 => _2.user, 'access', _3 => _3.id]);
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

   parseDataUrl(value) {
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

   async parseRemoteUrl(value) {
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

   mimeTypeFromUrl(value) {
    const normalized = value.split("?")[0].split("#")[0].toLowerCase();
    const extension = normalized.substring(normalized.lastIndexOf(".") + 1);
    if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
    if (extension === "png") return "image/png";
    if (extension === "webp") return "image/webp";
    return "image/png";
  }

   extensionForMimeType(mimeType) {
    if (mimeType === "image/jpeg") return "jpg";
    if (mimeType === "image/webp") return "webp";
    return "png";
  }
}

export const recipeImageStorageService = new RecipeImageStorageService();
