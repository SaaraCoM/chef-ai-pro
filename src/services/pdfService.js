 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import jsPDF from "jspdf";

import { renderRecipePdf } from "./recipePdfLayout";
import { enrichRecipeWithPictograms } from "@/services/recipeVisualPersistenceService";









async function imageDataFromUrl(url) {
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
      } catch (e2) {
        resolve(image);
      }
    };
    source.onerror = () => { globalThis.clearTimeout(timeout); resolve(image); };
    source.src = image.data;
  });
}

export const pdfService = {
  async buildBlob(recipe, opts = {}) {
    const accessible = opts.functionalDiversity === true;
    const enriched = accessible ? await enrichRecipeWithPictograms(recipe) : null;
    let missing = _nullishCoalesce(_optionalChain([enriched, 'optionalAccess', _ => _.pictogramsUnavailable]), () => ( false));
    const images = new Map();
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    await renderRecipePdf(doc, _nullishCoalesce(enriched, () => ( recipe)), {
      accessible,
      advanced: opts.advanced !== false,
      ingredientVisuals: _nullishCoalesce(_optionalChain([enriched, 'optionalAccess', _2 => _2.ingredientVisuals]), () => ( [])),
      loadImage: (url) => {
        if (!images.has(url)) images.set(url, imageDataFromUrl(url).then((image) => image ? shrinkImage(image, 1200) : null));
        return images.get(url);
      },
      onMissingPictogram: () => { missing = true; },
    });
    if (missing) _optionalChain([opts, 'access', _3 => _3.onMissingPictograms, 'optionalCall', _4 => _4()]);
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
    if (!navigator.share || !_optionalChain([navigator, 'access', _5 => _5.canShare, 'optionalCall', _6 => _6({ files: [new File([], "receta.pdf", { type: "application/pdf" })] })])) return false;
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
