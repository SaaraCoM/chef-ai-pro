import { useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { Recipe } from "@/models/recipe";

export function PdfExportButton({ recipe, advanced = true }: { recipe: Recipe; advanced?: boolean }) {
  const [loading, setLoading] = useState<"download" | "share" | null>(null);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  const handle = async (mode: "download" | "share") => {
    setLoading(mode);
    try {
      const { pdfService } = await import("@/services/pdfService");
      if (mode === "share") {
        const ok = await pdfService.share(recipe, { advanced });
        if (!ok) {
          await pdfService.download(recipe, { advanced });
          toast.info("Compartir no disponible: PDF descargado.");
        }
      } else {
        await pdfService.download(recipe, { advanced });
        toast.success("PDF descargado");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar el PDF");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex gap-2">
      <Button variant="outline" onClick={() => handle("download")} disabled={loading !== null}>
        {loading === "download" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
        {advanced ? "PDF avanzado" : "PDF básico"}
      </Button>
      {canShare && (
        <Button variant="outline" onClick={() => handle("share")} disabled={loading !== null}>
          {loading === "share" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
          Compartir
        </Button>
      )}
    </div>
  );
}
