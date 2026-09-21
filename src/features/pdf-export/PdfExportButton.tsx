import { useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { Recipe } from "@/models/recipe";
import { useTranslation } from "@/i18n/LanguageProvider";
import { useAuthStore } from "@/features/auth/authStore";
import { enrichRecipeWithPictograms } from "@/services/recipeVisualPersistenceService";

export function PdfExportButton({ recipe, advanced = true }: { recipe: Recipe; advanced?: boolean }) {
  const [loading, setLoading] = useState<"download" | "share" | null>(null);
  const { text } = useTranslation();
  const functionalDiversity = useAuthStore((state) => state.profile?.preferences.functionalDiversity === true);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  const handle = async (mode: "download" | "share") => {
    setLoading(mode);
    try {
      const { pdfService } = await import("@/services/pdfService");
      const pdfRecipe = functionalDiversity ? await enrichRecipeWithPictograms(recipe) : recipe;
      if (mode === "share") {
        const ok = await pdfService.share(pdfRecipe, { advanced, functionalDiversity });
        if (!ok) {
          await pdfService.download(pdfRecipe, { advanced, functionalDiversity });
          toast.info(text("Sharing is unavailable: PDF downloaded.", "Compartir no disponible: PDF descargado."));
        }
      } else {
        await pdfService.download(pdfRecipe, { advanced, functionalDiversity });
        toast.success(text("PDF downloaded", "PDF descargado"));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : text("The PDF could not be generated", "No se pudo generar el PDF"));
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex gap-2">
      <Button variant="outline" onClick={() => handle("download")} disabled={loading !== null}>
        {loading === "download" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
        {advanced ? text("Advanced PDF", "PDF avanzado") : text("Basic PDF", "PDF básico")}
      </Button>
      {canShare && (
        <Button variant="outline" onClick={() => handle("share")} disabled={loading !== null}>
          {loading === "share" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
          {text("Share", "Compartir")}
        </Button>
      )}
    </div>
  );
}
