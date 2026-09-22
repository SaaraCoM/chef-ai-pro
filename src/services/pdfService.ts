import jsPDF from "jspdf";
import type { Recipe } from "@/models/recipe";
import type { VisualElement } from "@/models/visualElement";
import { enrichRecipeWithPictograms } from "@/services/recipeVisualPersistenceService";

export interface PdfOptions {
  advanced?: boolean;
  functionalDiversity?: boolean;
  pictograms?: boolean;
  onMissingPictograms?: () => void;
}

const MARGIN = 40;
const LINE = 16;

async function imageDataFromUrl(url: string | undefined): Promise<{ data: string; format: "JPEG" | "PNG" | "WEBP" } | null> {
  if (!url) return null;
  if (url.startsWith("data:image/jpeg")) return { data: url, format: "JPEG" };
  if (url.startsWith("data:image/webp")) return { data: url, format: "WEBP" };
  if (url.startsWith("data:image/png")) return { data: url, format: "PNG" };
  try {
    const response = await fetch(url, { mode: "cors", signal: AbortSignal.timeout(9000) });
    if (!response.ok) return null;
    const blob = await response.blob();
    const format = blob.type === "image/jpeg" ? "JPEG" : blob.type === "image/webp" ? "WEBP" : blob.type === "image/png" ? "PNG" : null;
    if (!format) return null;
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    }).then((data) => data ? { data, format } : null);
  } catch {
    return null;
  }
}

async function shrinkImage(image: { data: string; format: "JPEG" | "PNG" | "WEBP" }, maxDimension: number) {
  if (typeof Image === "undefined" || typeof document === "undefined") return image;
  return new Promise<typeof image>((resolve) => {
    const source = new Image();
    const timeout = globalThis.setTimeout(() => resolve(image), 3000);
    source.onload = () => {
      globalThis.clearTimeout(timeout);
      try {
      const scale = Math.min(1, maxDimension / Math.max(source.naturalWidth, source.naturalHeight));
      if (scale === 1) {
        resolve(image);
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        resolve(image);
        return;
      }
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      resolve({ data: canvas.toDataURL("image/png"), format: "PNG" });
      } catch {
        resolve(image);
      }
    };
    source.onerror = () => { globalThis.clearTimeout(timeout); resolve(image); };
    source.src = image.data;
  });
}

function addHeading(doc: jsPDF, text: string, y: number, size = 16): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(size);
  doc.setTextColor(200, 80, 30);
  doc.text(text, MARGIN, y);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  return y + size + 6;
}

function ensureSpace(doc: jsPDF, y: number, needed = LINE): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + needed > pageHeight - MARGIN) {
    doc.addPage();
    return MARGIN;
  }
  return y;
}

function writeLines(doc: jsPDF, text: string, y: number, maxWidth: number, lh = LINE): number {
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  for (const line of lines) {
    y = ensureSpace(doc, y, lh);
    doc.text(line, MARGIN, y);
    y += lh;
  }
  return y;
}

export const pdfService = {
  async buildBlob(recipe: Recipe, opts: PdfOptions = {}): Promise<Blob> {
    const advanced = opts.advanced !== false;
    const pictograms = opts.pictograms ?? opts.functionalDiversity === true;
    const accessible = opts.functionalDiversity === true || pictograms;
    const enriched = pictograms ? await enrichRecipeWithPictograms(recipe) : null;
    if (enriched) recipe = enriched;
    let missingPictograms = enriched?.pictogramsUnavailable ?? false;
    const credits = new Set<string>();
    const images = new Map<string, ReturnType<typeof imageDataFromUrl>>();
    const bodyLine = accessible ? 21 : LINE;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - MARGIN * 2;
    const addPictograms = async (visuals: VisualElement[], position: number): Promise<number> => {
      for (const visual of visuals.filter((item) => item.type === "pictogram").sort((a, b) => a.orderIndex - b.orderIndex).slice(0, 4)) {
        if (!visual.url) { missingPictograms = true; continue; }
        if (!images.has(visual.url)) images.set(visual.url, imageDataFromUrl(visual.url).then((image) => image ? shrinkImage(image, 192) : null));
        const image = await images.get(visual.url);
        if (!image) { missingPictograms = true; continue; }
        position = ensureSpace(doc, position, 90);
        try {
          const { width, height } = doc.getImageProperties(image.data);
          const scale = 64 / Math.max(width, height);
          doc.addImage(image.data, image.format, MARGIN, position, width * scale, height * scale, undefined, "FAST");
          position += 78;
          position = writeLines(doc, visual.altText, position, contentWidth, bodyLine);
          if (visual.attribution) {
            credits.add(`${visual.attribution.author} | ${visual.attribution.sourceUrl}${visual.attribution.licenseUrl ? ` | ${visual.attribution.licenseUrl}` : ""}`);
          }
        } catch { missingPictograms = true; }
      }
      return position;
    };

    // Cover
    doc.setFillColor(accessible ? 255 : 255, accessible ? 255 : 240, accessible ? 255 : 225);
    doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(200, 80, 30);
    doc.text("NotCooked", MARGIN, 80);

    doc.setFontSize(32);
    doc.setTextColor(0, 0, 0);
    const titleLines = doc.splitTextToSize(recipe.title, contentWidth) as string[];
    let y = 160;
    titleLines.forEach((l) => { doc.text(l, MARGIN, y); y += 36; });

    const coverImage = await imageDataFromUrl(recipe.coverImageUrl ?? recipe.imageUrl);
    if (coverImage) {
      try {
        doc.addImage(coverImage.data, coverImage.format, MARGIN, 290, contentWidth, 210, undefined, "FAST");
      } catch {
        // A remote image can have an unsupported encoding; text export remains valid.
      }
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(accessible ? 16 : 13);
    doc.setTextColor(0, 0, 0);
    if (recipe.summary.whatItIs) {
      y += 8;
      y = writeLines(doc, recipe.summary.whatItIs, y, contentWidth, accessible ? 24 : 18);
    }

    y += 30;
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(
      `${recipe.summary.difficulty}  •  ${recipe.summary.estimatedTimeMinutes} min  •  ${recipe.servings} raciones  •  ${recipe.nutritionAnalysis?.perServing.kcal ?? recipe.kcal} kcal`,
      MARGIN,
      y
    );

    // Recipe details page
    doc.addPage();
    y = MARGIN;
    y = addHeading(doc, "Ingredientes", y, 18);
    doc.setFontSize(accessible ? 14 : 11);
    for (const [index, ing] of recipe.ingredients.entries()) {
      const qty = ing.quantity ? `${ing.quantity} ${ing.unit}`.trim() : "";
      const line = `• ${qty ? qty + " — " : ""}${ing.name}`;
      y = writeLines(doc, line, y, contentWidth, bodyLine);
      if (enriched) y = await addPictograms(enriched.ingredientVisuals[index] ?? [], y);
      if (ing.substitutions?.length) {
        doc.setTextColor(120, 100, 90);
        y = writeLines(doc, `   Sustituciones: ${ing.substitutions.join(", ")}`, y, contentWidth, accessible ? 19 : 14);
        doc.setTextColor(0, 0, 0);
      }
    }

    y += 10;
    y = ensureSpace(doc, y, 60);
    y = addHeading(doc, "Utensilios", y, 18);
    doc.setFontSize(accessible ? 14 : 11);
    recipe.tools.forEach((t) => {
      y = writeLines(doc, `• ${t.name}${t.alternative ? ` (alt: ${t.alternative})` : ""}`, y, contentWidth, bodyLine);
    });

    y += 10;
    y = ensureSpace(doc, y, 60);
    y = addHeading(doc, "Preparación", y, 18);
    doc.setFontSize(accessible ? 14 : 11);
    for (const [i, s] of recipe.steps.entries()) {
      y = ensureSpace(doc, y, 40);
      doc.setFont("helvetica", "bold");
      y = writeLines(doc, `${i + 1}. ${s.title || "Paso"}`, y, contentWidth, bodyLine);
      doc.setFont("helvetica", "normal");
      y = writeLines(doc, s.instruction || s.text, y, contentWidth, bodyLine);
      if (pictograms) y = await addPictograms(s.visuals ?? [], y);
      if (s.visualCue) {
        doc.setTextColor(0, 0, 0);
        y = writeLines(doc, `Señal visual: ${s.visualCue}`, y, contentWidth, accessible ? 19 : 14);
        doc.setTextColor(0, 0, 0);
      }
      if (s.timerSeconds > 0) {
        doc.setTextColor(200, 80, 30);
        y = writeLines(doc, `⏱  ${Math.round(s.timerSeconds / 60)} min`, y, contentWidth, 14);
        doc.setTextColor(40, 40, 40);
      }
      y += 6;
    }

    if (advanced && recipe.keyPoints) {
      y = ensureSpace(doc, y, 80);
      y = addHeading(doc, "Puntos clave", y, 18);
      const groups: [string, string[]][] = [
        ["Técnicas críticas", recipe.keyPoints.criticalTechniques],
        ["Errores comunes", recipe.keyPoints.commonMistakes],
        ["Cómo saber que está listo", recipe.keyPoints.howToKnowItIsDone],
      ];
      groups.forEach(([label, arr]) => {
        if (!arr?.length) return;
        doc.setFont("helvetica", "bold");
        y = ensureSpace(doc, y);
        doc.text(label, MARGIN, y);
        y += LINE;
        doc.setFont("helvetica", "normal");
        arr.forEach((it) => (y = writeLines(doc, `• ${it}`, y, contentWidth)));
        y += 6;
      });
    }

    if (advanced && recipe.nutritionAnalysis) {
      const nutrition = recipe.nutritionAnalysis;
      const perServing = nutrition.perServing;
      y = ensureSpace(doc, y, 100);
      y = addHeading(doc, "Analisis nutricional", y, 18);
      y = writeLines(
        doc,
        `Por racion: ${perServing.kcal} kcal, ${perServing.proteinGrams} g proteina, ${perServing.carbsGrams} g hidratos, ${perServing.fatGrams} g grasa, ${perServing.fiberGrams} g fibra, ${perServing.sugarGrams} g azucar y ${perServing.sodiumMilligrams} mg sodio.`,
        y,
        contentWidth,
      );
      if (nutrition.macroBalance) y = writeLines(doc, nutrition.macroBalance, y + 4, contentWidth, 14);
      if (nutrition.highlights.length) {
        doc.setFont("helvetica", "bold");
        y = ensureSpace(doc, y + 6);
        doc.text("Puntos positivos", MARGIN, y);
        doc.setFont("helvetica", "normal");
        y += LINE;
        nutrition.highlights.forEach((item) => (y = writeLines(doc, `• ${item}`, y, contentWidth, 14)));
      }
      if (nutrition.cautions.length) {
        doc.setFont("helvetica", "bold");
        y = ensureSpace(doc, y + 6);
        doc.text("A tener en cuenta", MARGIN, y);
        doc.setFont("helvetica", "normal");
        y += LINE;
        nutrition.cautions.forEach((item) => (y = writeLines(doc, `• ${item}`, y, contentWidth, 14)));
      }
    }

    if (advanced && recipe.variations?.length) {
      y = ensureSpace(doc, y, 60);
      y = addHeading(doc, "Variaciones", y, 18);
      recipe.variations.forEach((v) => (y = writeLines(doc, `• ${v}`, y, contentWidth)));
    }

    if (!advanced) {
      y = ensureSpace(doc, y, 40);
      doc.setTextColor(150, 120, 110);
      doc.setFontSize(10);
      y = writeLines(doc, "Versión básica. Hazte Premium para incluir técnicas, errores comunes y variaciones.", y + 10, contentWidth, 14);
    }

    if (credits.size) {
      y = ensureSpace(doc, y, 60);
      y = addHeading(doc, "Créditos de pictogramas", y, 16);
      credits.forEach((credit) => { y = writeLines(doc, credit, y, contentWidth, 16); });
    }
    if (missingPictograms) {
      y = ensureSpace(doc, y, 60);
      writeLines(doc, "Algunos pictogramas no están disponibles. Se conserva la receta escrita.", y, contentWidth, 16);
      opts.onMissingPictograms?.();
    }
    return doc.output("blob");
  },

  async download(recipe: Recipe, opts: PdfOptions = {}) {
    const blob = await this.buildBlob(recipe, opts);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safe = recipe.title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "receta";
    a.download = `${safe}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async share(recipe: Recipe, opts: PdfOptions = {}): Promise<boolean> {
    if (!navigator.share || !navigator.canShare?.({ files: [new File([], "receta.pdf", { type: "application/pdf" })] })) return false;
    const blob = await this.buildBlob(recipe, opts);
    const file = new File([blob], `${recipe.title}.pdf`, { type: "application/pdf" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title: recipe.title, text: "Mi receta de NotCooked" });
      return true;
    }
    return false;
  },
};
