 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import jsPDF from "jspdf";


const MARGIN = 40;
const LINE = 16;

async function imageDataFromUrl(url) {
  if (!url) return null;
  if (url.startsWith("data:image/jpeg")) return { data: url, format: "JPEG" };
  if (url.startsWith("data:image/webp")) return { data: url, format: "WEBP" };
  if (url.startsWith("data:image/png")) return { data: url, format: "PNG" };
  try {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) return null;
    const blob = await response.blob();
    const format = blob.type === "image/jpeg" ? "JPEG" : blob.type === "image/webp" ? "WEBP" : blob.type === "image/png" ? "PNG" : null;
    if (!format) return null;
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    }).then((data) => data ? { data, format } : null);
  } catch (e) {
    return null;
  }
}

async function shrinkImage(image, maxDimension) {
  if (typeof Image === "undefined" || typeof document === "undefined") return image;
  return new Promise((resolve) => {
    const source = new Image();
    source.onload = () => {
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
    };
    source.onerror = () => resolve(image);
    source.src = image.data;
  });
}

function addHeading(doc, text, y, size = 16) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(size);
  doc.setTextColor(200, 80, 30);
  doc.text(text, MARGIN, y);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  return y + size + 6;
}

function ensureSpace(doc, y, needed = LINE) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + needed > pageHeight - MARGIN) {
    doc.addPage();
    return MARGIN;
  }
  return y;
}

function writeLines(doc, text, y, maxWidth, lh = LINE) {
  const lines = doc.splitTextToSize(text, maxWidth) ;
  for (const line of lines) {
    y = ensureSpace(doc, y, lh);
    doc.text(line, MARGIN, y);
    y += lh;
  }
  return y;
}

export const pdfService = {
  async buildBlob(recipe, opts = {}) {
    const advanced = opts.advanced !== false;
    const accessible = opts.functionalDiversity === true;
    const bodyLine = accessible ? 21 : LINE;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - MARGIN * 2;

    // Cover
    doc.setFillColor(accessible ? 255 : 255, accessible ? 255 : 240, accessible ? 255 : 225);
    doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(200, 80, 30);
    doc.text("NotCooked", MARGIN, 80);

    doc.setFontSize(32);
    doc.setTextColor(0, 0, 0);
    const titleLines = doc.splitTextToSize(recipe.title, contentWidth) ;
    let y = 160;
    titleLines.forEach((l) => { doc.text(l, MARGIN, y); y += 36; });

    const coverImage = await imageDataFromUrl(_nullishCoalesce(recipe.coverImageUrl, () => ( recipe.imageUrl)));
    if (coverImage) {
      try {
        doc.addImage(coverImage.data, coverImage.format, MARGIN, 290, contentWidth, 210, undefined, "FAST");
      } catch (e2) {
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
      `${recipe.summary.difficulty}  •  ${recipe.summary.estimatedTimeMinutes} min  •  ${recipe.servings} raciones  •  ${_nullishCoalesce(_optionalChain([recipe, 'access', _ => _.nutritionAnalysis, 'optionalAccess', _2 => _2.perServing, 'access', _3 => _3.kcal]), () => ( recipe.kcal))} kcal`,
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
      y = writeLines(doc, line, y, contentWidth, bodyLine);
      if (_optionalChain([ing, 'access', _4 => _4.substitutions, 'optionalAccess', _5 => _5.length])) {
        doc.setTextColor(120, 100, 90);
        y = writeLines(doc, `   Sustituciones: ${ing.substitutions.join(", ")}`, y, contentWidth, accessible ? 19 : 14);
        doc.setTextColor(0, 0, 0);
      }
    });

    y += 10;
    y = ensureSpace(doc, y, 60);
    y = addHeading(doc, "Utensilios", y, 18);
    recipe.tools.forEach((t) => {
      y = writeLines(doc, `• ${t.name}${t.alternative ? ` (alt: ${t.alternative})` : ""}`, y, contentWidth, bodyLine);
    });

    y += 10;
    y = ensureSpace(doc, y, 60);
    y = addHeading(doc, "Preparación", y, 18);
    for (const [i, s] of recipe.steps.entries()) {
      y = ensureSpace(doc, y, 40);
      doc.setFont("helvetica", "bold");
      doc.text(`${i + 1}. ${s.title || "Paso"}`, MARGIN, y);
      doc.setFont("helvetica", "normal");
      y += LINE;
      y = writeLines(doc, s.instruction || s.text, y, contentWidth, bodyLine);
      if (accessible && _optionalChain([s, 'access', _6 => _6.visuals, 'optionalAccess', _7 => _7.length])) {
        const visualUrls = s.visuals.filter((visual) => visual.type === "pictogram" && visual.url).slice(0, 4);
        for (const visual of visualUrls) {
          const visualImage = await imageDataFromUrl(visual.url).then((image) => image ? shrinkImage(image, 128) : null);
          if (!visualImage) continue;
          y = ensureSpace(doc, y, 72);
          try {
            doc.addImage(visualImage.data, visualImage.format, MARGIN, y, 56, 56, undefined, "FAST");
            y += 62;
          } catch (e3) {
            // Keep the textual step when a pictogram cannot be embedded.
          }
        }
      }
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
      const groups = [
        ["Técnicas críticas", recipe.keyPoints.criticalTechniques],
        ["Errores comunes", recipe.keyPoints.commonMistakes],
        ["Cómo saber que está listo", recipe.keyPoints.howToKnowItIsDone],
      ];
      groups.forEach(([label, arr]) => {
        if (!_optionalChain([arr, 'optionalAccess', _8 => _8.length])) return;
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

    if (advanced && _optionalChain([recipe, 'access', _9 => _9.variations, 'optionalAccess', _10 => _10.length])) {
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

  async download(recipe, opts = {}) {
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

  async share(recipe, opts = {}) {
    const blob = await this.buildBlob(recipe, opts);
    const file = new File([blob], `${recipe.title}.pdf`, { type: "application/pdf" });
    const nav = navigator ;
    if (nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title: recipe.title, text: "Mi receta de NotCooked" });
      return true;
    }
    return false;
  },
};
