import jsPDF from "jspdf";
import type { Recipe } from "@/models/recipe";
import type { ShoppingListWithItems } from "@/services/shoppingListService";

const MARGIN = 40;
const LINE = 16;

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
  async buildBlob(recipe: Recipe, opts: { advanced?: boolean } = {}): Promise<Blob> {
    const advanced = opts.advanced !== false;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - MARGIN * 2;

    // Cover
    doc.setFillColor(255, 240, 225);
    doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(200, 80, 30);
    doc.text("NotCooked", MARGIN, 80);

    doc.setFontSize(32);
    doc.setTextColor(30, 25, 20);
    const titleLines = doc.splitTextToSize(recipe.title, contentWidth) as string[];
    let y = 160;
    titleLines.forEach((l) => { doc.text(l, MARGIN, y); y += 36; });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    doc.setTextColor(80, 70, 65);
    if (recipe.summary.whatItIs) {
      y += 8;
      y = writeLines(doc, recipe.summary.whatItIs, y, contentWidth, 18);
    }

    y += 30;
    doc.setFontSize(12);
    doc.setTextColor(120, 100, 90);
    doc.text(
      `${recipe.summary.difficulty}  •  ${recipe.summary.estimatedTimeMinutes} min  •  ${recipe.servings} raciones  •  ${recipe.kcal} kcal`,
      MARGIN,
      y
    );

    // Recipe details page
    doc.addPage();
    y = MARGIN;
    y = addHeading(doc, "Ingredientes", y, 18);
    recipe.ingredients.forEach((ing) => {
      const qty = ing.quantity ? `${ing.quantity} ${ing.unit}`.trim() : "";
      const line = `• ${qty ? qty + " — " : ""}${ing.name}`;
      y = writeLines(doc, line, y, contentWidth);
      if (ing.substitutions?.length) {
        doc.setTextColor(120, 100, 90);
        y = writeLines(doc, `   Sustituciones: ${ing.substitutions.join(", ")}`, y, contentWidth, 14);
        doc.setTextColor(40, 40, 40);
      }
    });

    y += 10;
    y = ensureSpace(doc, y, 60);
    y = addHeading(doc, "Utensilios", y, 18);
    recipe.tools.forEach((t) => {
      y = writeLines(doc, `• ${t.name}${t.alternative ? ` (alt: ${t.alternative})` : ""}`, y, contentWidth);
    });

    y += 10;
    y = ensureSpace(doc, y, 60);
    y = addHeading(doc, "Preparación", y, 18);
    recipe.steps.forEach((s, i) => {
      y = ensureSpace(doc, y, 40);
      doc.setFont("helvetica", "bold");
      doc.text(`Paso ${i + 1}`, MARGIN, y);
      doc.setFont("helvetica", "normal");
      y += LINE;
      y = writeLines(doc, s.text, y, contentWidth);
      if (s.visualCue) {
        doc.setTextColor(120, 100, 90);
        y = writeLines(doc, `Señal visual: ${s.visualCue}`, y, contentWidth, 14);
        doc.setTextColor(40, 40, 40);
      }
      if (s.timerSeconds > 0) {
        doc.setTextColor(200, 80, 30);
        y = writeLines(doc, `⏱  ${Math.round(s.timerSeconds / 60)} min`, y, contentWidth, 14);
        doc.setTextColor(40, 40, 40);
      }
      y += 6;
    });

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

    return doc.output("blob");
  },

  async download(recipe: Recipe, opts: { advanced?: boolean } = {}) {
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

  async share(recipe: Recipe, opts: { advanced?: boolean } = {}): Promise<boolean> {
    const blob = await this.buildBlob(recipe, opts);
    const file = new File([blob], `${recipe.title}.pdf`, { type: "application/pdf" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title: recipe.title, text: "Mi receta de NotCooked" });
      return true;
    }
    return false;
  },

  buildShoppingListBlob(listData: ShoppingListWithItems, options: { hideChecked?: boolean } = {}): Blob {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - MARGIN * 2;
    const items = options.hideChecked
      ? listData.items.filter((item) => !item.checked)
      : listData.items;

    // Header band
    doc.setFillColor(253, 249, 245);
    doc.rect(0, 0, pageWidth, 108, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(220, 88, 25);
    doc.text("NOTCOOKED  ·  LISTA DE LA COMPRA", MARGIN, 42);

    doc.setFontSize(22);
    doc.setTextColor(30, 25, 20);
    const titleLines = doc.splitTextToSize(listData.list.title || "Lista de la compra", contentWidth) as string[];
    let y = 72;
    titleLines.slice(0, 2).forEach((line) => {
      doc.text(line, MARGIN, y);
      y += 24;
    });

    const total = listData.items.length;
    const checked = listData.items.filter((item) => item.checked).length;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(110, 96, 86);
    doc.text(`${checked}/${total} marcados  ·  Generado ${new Date().toLocaleDateString("es-ES")}`, MARGIN, 98);

    y = 132;
    if (items.length === 0) {
      doc.setFontSize(12);
      doc.setTextColor(90, 80, 72);
      doc.text("La lista está vacía.", MARGIN, y);
      return doc.output("blob");
    }

    const grouped = new Map<string, typeof items>();
    for (const item of items) {
      const cat = item.category || "Otros";
      const bucket = grouped.get(cat) ?? [];
      bucket.push(item);
      grouped.set(cat, bucket);
    }

    for (const [category, catItems] of grouped.entries()) {
      y = ensureSpace(doc, y, 42);
      y = addHeading(doc, category, y, 13);

      for (const item of catItems) {
        y = ensureSpace(doc, y, 20);
        // Checkbox square
        doc.setDrawColor(item.checked ? 220 : 170, item.checked ? 88 : 155, item.checked ? 25 : 145);
        doc.setLineWidth(1);
        doc.rect(MARGIN, y - 9, 10, 10, "S");
        if (item.checked) {
          doc.setFillColor(220, 88, 25);
          doc.rect(MARGIN + 2, y - 7, 6, 6, "F");
        }

        const amount = item.quantity === null ? "al gusto" : `${item.quantity} ${item.unit}`.trim();
        const label = `${item.name} — ${amount}`;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(11);
        doc.setTextColor(item.checked ? 140 : 40, item.checked ? 130 : 35, item.checked ? 120 : 30);
        const lines = doc.splitTextToSize(label, contentWidth - 20) as string[];
        lines.forEach((line, idx) => {
          if (idx > 0) y = ensureSpace(doc, y, LINE);
          doc.text(line, MARGIN + 18, y);
          y += LINE;
        });
      }
      y += 8;
    }

    return doc.output("blob");
  },

  downloadShoppingList(listData: ShoppingListWithItems, options: { hideChecked?: boolean } = {}): void {
    const blob = this.buildShoppingListBlob(listData, options);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safe = (listData.list.title || "lista-compra").replace(/[^a-z0-9-_ ]/gi, "").trim() || "lista-compra";
    a.download = `${safe}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};