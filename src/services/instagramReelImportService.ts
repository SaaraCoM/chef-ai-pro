import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import { instagramImportPreviewSchema, type InstagramImportPreview } from "@/models/instagramImport";
import type { AppLanguage } from "@/models/language";

export const instagramReelImportService = {
  async preview(url: string, language: AppLanguage): Promise<InstagramImportPreview> {
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) throw new AppError("Tu sesión ha caducado.", "auth/session-missing");

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 18_000);
    try {
      const response = await fetch("/api/import-instagram-reel", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ url, language }),
        signal: controller.signal,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new AppError(body?.error?.message || "No se pudo importar el Reel.", body?.error?.code || `http/${response.status}`);
      }
      return instagramImportPreviewSchema.parse(body);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw new AppError("Instagram ha tardado demasiado en responder.", "instagram/timeout");
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  },
};

