import { useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { Recipe } from "@/models/recipe";
import { useTranslation } from "@/i18n/LanguageProvider";
import { useAuthStore } from "@/features/auth/authStore";
import { resolveVisualMode } from "@/models/visualSupport";

export function PdfExportButton({ recipe, advanced = true }: { recipe: Recipe; advanced?: boolean }) {
  const [loading, setLoading] = useState<"download" | "share" | null>(null);
  const { text } = useTranslation();
  const profile = useAuthStore((state) => state.profile);
  const functionalDiversity = profile?.preferences.functionalDiversity === true;
  const pictograms = resolveVisualMode(profile?.preferences) === "pictograms";
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  const handle = async (mode: "download" | "share") => {
    if (!profile || loading) return;
    setLoading(mode);
    try {
      const { pdfService } = await import("@/services/pdfService");
      let missingPictograms = false;
      const options = { advanced, functionalDiversity, pictograms, onMissingPictograms: () => { missingPictograms = true; } };
      if (mode === "share") {
        const ok = await pdfService.share(recipe, options);
        if (!ok) {
          await pdfService.download(recipe, options);
          toast.info(text("Sharing is unavailable: PDF downloaded.", "Compartir no disponible: PDF descargado."));
        }
      } else {
        await pdfService.download(recipe, options);
        toast.success(text("PDF downloaded", "PDF descargado"));
      }
      if (missingPictograms) toast.warning(text("Some pictograms could not be included. Check your connection and export again.", "No se pudieron incluir algunos pictogramas. Comprueba la conexión y vuelve a exportar."));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : text("The PDF could not be generated", "No se pudo generar el PDF"));
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2" aria-busy={loading !== null}>
      <Button variant="outline" onClick={() => handle("download")} disabled={loading !== null || !profile}>
        {loading === "download" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
        {advanced ? text("Advanced PDF", "PDF avanzado") : text("Basic PDF", "PDF básico")}
      </Button>
      {canShare && (
        <Button variant="outline" onClick={() => handle("share")} disabled={loading !== null || !profile}>
          {loading === "share" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
          {text("Share", "Compartir")}
        </Button>
      )}
    </div>
  );
}
