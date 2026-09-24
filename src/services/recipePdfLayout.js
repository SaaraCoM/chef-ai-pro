 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }












// A4 layout based on the two supplied templates. All positions are in points.
export async function renderRecipePdf(doc, recipe, options) {
  const margin = 34;
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const content = width - margin * 2;
  const bottom = height - 42;
  const brown = "#503023";
  const muted = "#765848";
  const orange = "#B7470B";
  const cream = "#FFFBF5";
  const peach = "#FFF0E0";
  const credits = new Set();
  let y = 28;
  let missing = false;
  const fontSize = options.accessible ? 13 : 11;
  const lineHeight = options.accessible ? 19 : 16;
  const font = (size = fontSize, color = brown, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  const background = () => { doc.setFillColor(cream); doc.rect(0, 0, width, height, "F"); };
  const nextPage = () => { doc.addPage(); background(); y = margin; };
  const space = (needed) => { if (y + needed > bottom) nextPage(); };
  const box = (x, top, w, h, border = false) => {
    doc.setFillColor(peach);
    doc.setDrawColor("#EDAA7D");
    doc.setLineWidth(0.5);
    doc.roundedRect(x, top, w, h, 11, 11, border ? "FD" : "F");
  };
  const lines = (text, w, size = fontSize) => {
    font(size);
    return doc.splitTextToSize(text, w) ;
  };
  const paragraph = (text, size = fontSize, color = brown) => {
    for (const line of lines(text, content, size)) {
      space(lineHeight);
      font(size, color);
      doc.text(line, margin, y + size);
      y += lineHeight;
    }
  };
  const heading = (text) => {
    space(65); font(19); doc.text(text, margin, y + 19); y += 33;
  };
  const unavailable = () => { missing = true; options.onMissingPictogram(); };
  const picture = async (url, x, top, w, h, label, pictogram = false) => {
    if (url) {
      try {
        const image = await options.loadImage(url);
        if (image) {
          const dimensions = doc.getImageProperties(image.data);
          const scale = Math.min(w / dimensions.width, h / dimensions.height);
          doc.addImage(image.data, image.format, x + (w - dimensions.width * scale) / 2, top + (h - dimensions.height * scale) / 2,
            dimensions.width * scale, dimensions.height * scale, undefined, "FAST");
          return;
        }
      } catch (e) { /* The written recipe remains available if an image is invalid. */ }
    }
    if (pictogram) unavailable();
    font(10, muted);
    const fallback = lines(label, w - 12, 10);
    font(10, muted);
    doc.text(fallback, x + w / 2, top + h / 2 - (fallback.length - 1) * 6, { align: "center" });
  };
  const credit = (visual) => {
    if (visual.attribution) credits.add(`${visual.attribution.author} | ${visual.attribution.sourceUrl}${visual.attribution.licenseUrl ? ` | ${visual.attribution.licenseUrl}` : ""}`);
  };

  background();
  doc.setProperties({ title: recipe.title, subject: options.accessible ? "Receta con pictogramas" : "Receta con fotografías", creator: "NotCooked" });
  box(margin, y, content, 109);
  await picture(recipe.coverImageUrl || recipe.imageUrl, margin + 8, y + 8, content - 16, 93, "Fotografía del plato no disponible");
  y += 121;
  for (const line of lines(recipe.title, content, 28)) {
    space(34); font(28); doc.text(line, margin, y + 28); y += 34;
  }
  y += 4;
  paragraph(recipe.summary.whatItIs || recipe.description || "", 11, muted);
  y += 14;

  // Keep the narrow ingredient card centered, continuing it on later pages as needed.
  const cardWidth = options.accessible ? 290 : 252;
  const cardX = (width - cardWidth) / 2;
  const ingredientTextWidth = cardWidth - (options.accessible ? 119 : 36);
  let cardTop = y;
  const finishCard = () => {
    doc.setDrawColor("#EDAA7D"); doc.setLineWidth(0.5);
    doc.roundedRect(cardX, cardTop, cardWidth, y - cardTop, 11, 11, "S");
  };
  const ingredientHeader = () => {
    space(110); cardTop = y; box(cardX, y, cardWidth, 42);
    doc.rect(cardX, y + 24, cardWidth, 18, "F");
    font(18, orange); doc.text("Ingredientes", cardX + 18, y + 27); y += 42;
  };
  ingredientHeader();
  if (!recipe.ingredients.length) {
    box(cardX, y, cardWidth, 42, true); font(11); doc.text("Sin ingredientes indicados", cardX + 18, y + 24); y += 42;
  }
  for (const [index, ingredient] of recipe.ingredients.entries()) {
    const text = [ingredient.name, `${ingredient.quantity} ${ingredient.unit}`.trim(),
      ...(ingredient.substitutions.length ? [`Sustituciones: ${ingredient.substitutions.join(", ")}`] : [])];
    const wrapped = text.flatMap((item) => lines(item, ingredientTextWidth));
    let offset = 0;
    while (offset < wrapped.length) {
      if (y + 70 > bottom) { finishCard(); nextPage(); ingredientHeader(); }
      const count = Math.max(1, Math.floor((bottom - y - 24) / lineHeight));
      const chunk = wrapped.slice(offset, offset + count);
      const rowHeight = Math.max(options.accessible ? 70 : 47, chunk.length * lineHeight + 20);
      doc.setFillColor(peach); doc.rect(cardX, y, cardWidth, rowHeight, "F");
      font(); doc.text(chunk, cardX + 18, y + 18, { lineHeightFactor: lineHeight / fontSize });
      if (options.accessible && offset === 0) {
        const visual = _optionalChain([options, 'access', _ => _.ingredientVisuals, 'access', _2 => _2[index], 'optionalAccess', _3 => _3.find, 'call', _4 => _4((item) => item.type === "pictogram")]);
        await picture(_optionalChain([visual, 'optionalAccess', _5 => _5.url]), cardX + cardWidth - 88, y + 8, 74, 54, "Imagen no disponible", true);
        if (visual) credit(visual);
      }
      y += rowHeight; offset += chunk.length;
    }
  }
  finishCard();
  y += 18;
  heading("Preparación");
  if (!recipe.steps.length) paragraph("Sin pasos indicados.");
  for (const [index, step] of recipe.steps.entries()) {
    const textWidth = options.accessible ? content : content - 205;
    const title = lines(step.title || `Paso ${index + 1}`, textWidth - 48, 17);
    const details = [step.instruction || step.text,
      ...(step.visualCue ? [`Señal visual: ${step.visualCue}`] : []),
      ...(step.timerSeconds || step.timeMinutes ? [`Tiempo: ${step.timerSeconds ? Math.max(1, Math.round(step.timerSeconds / 60)) : step.timeMinutes} min`] : [])];
    const body = details.flatMap((item) => lines(item, textWidth));
    // Split even unusually long titles/instructions; no card can exceed a page.
    const rows = [...title.map((text) => ({ text, title: true })), ...body.map((text) => ({ text, title: false }))];
    let offset = 0;
    while (offset < rows.length) {
      space(options.accessible ? 110 : 133);
      const rowLine = Math.max(lineHeight, 22);
      const remainingRows = rows.length - offset;
      const fits = remainingRows * rowLine + 65 <= bottom - y;
      const count = fits ? remainingRows : Math.max(1, Math.floor((bottom - y - 75) / rowLine));
      const chunk = rows.slice(offset, offset + count);
      const blockHeight = Math.max(options.accessible ? 58 : 133, chunk.length * rowLine + 28);
      if (!options.accessible) box(margin, y, content, blockHeight);
      doc.setFillColor(orange); doc.roundedRect(margin + (options.accessible ? 0 : 14), y + 10, 35, 35, 9, 9, "F");
      font(18, "#FFFFFF"); doc.text(String(index + 1).padStart(2, "0"), margin + (options.accessible ? 17.5 : 31.5), y + 34, { align: "center" });
      let textY = y + 26;
      for (const row of chunk) {
        font(row.title ? 17 : fontSize, row.title ? brown : muted);
        const inset = row.title || textY < y + 54 ? 60 : (options.accessible ? 0 : 14);
        // First body lines also reserve the number badge's width.
        if (!row.title && inset === 60) textY = Math.max(textY, y + 65);
        doc.text(row.text, margin + (row.title ? 60 : (options.accessible ? 0 : 14)), textY);
        textY += rowLine;
      }
      if (!options.accessible && offset === 0) {
        const photo = _optionalChain([step, 'access', _6 => _6.visuals, 'optionalAccess', _7 => _7.find, 'call', _8 => _8((visual) => visual.type === "photo")]);
        const photoX = width - margin - 171;
        box(photoX, y + 15, 157, 103, true);
        await picture(step.imageUrl || _optionalChain([photo, 'optionalAccess', _9 => _9.url]), photoX + 6, y + 21, 145, 91, "Fotografía del paso no disponible");
        if (photo) credit(photo);
      }
      y += Math.max(blockHeight, textY - y + 8) + 12;
      offset += chunk.length;
    }
    if (options.accessible) {
      const visuals = (_nullishCoalesce(step.visuals, () => ( []))).filter((item) => item.type === "pictogram").sort((a, b) => a.orderIndex - b.orderIndex).slice(0, 4);
      if (!visuals.length) { unavailable(); paragraph("Pictogramas no disponibles.", 11, muted); }
      for (let first = 0; first < visuals.length; first += 3) {
        const group = visuals.slice(first, first + 3);
        const cellWidth = (content - 18) / 3;
        const labels = group.map((visual) => lines(visual.altText, cellWidth - 16, 11));
        const labelRows = Math.max(...labels.map((label) => label.length));
        // Long labels are written below the image row using normal paginated text.
        const longLabels = labelRows > 6;
        const rowHeight = 78 + (longLabels ? 0 : labelRows * 15);
        space(rowHeight);
        for (const [i, visual] of group.entries()) {
          const x = margin + i * (cellWidth + 9);
          box(x, y, cellWidth, rowHeight);
          await picture(visual.url, x + 8, y + 6, cellWidth - 16, 64, "Imagen no disponible", true);
          if (!longLabels) { font(11, muted); doc.text(labels[i], x + cellWidth / 2, y + 82, { align: "center", lineHeightFactor: 15 / 11 }); }
          credit(visual);
        }
        y += rowHeight + 12;
        if (longLabels) group.forEach((visual) => paragraph(visual.altText));
      }
    }
    y += 4;
  }

  // Extra recipe information follows the template, without displacing its main sections.
  const section = (title, items) => {
    if (!items.length) return;
    y += 12; heading(title); items.forEach((item) => { paragraph(item); y += 5; });
  };
  section("Utensilios", recipe.tools.map((tool) => `${tool.name}${tool.alternative ? ` (alternativa: ${tool.alternative})` : ""}`));
  section("Información de la receta", [`${recipe.summary.difficulty} · ${recipe.summary.estimatedTimeMinutes} min · ${recipe.servings} raciones · ${_nullishCoalesce(_optionalChain([recipe, 'access', _10 => _10.nutritionAnalysis, 'optionalAccess', _11 => _11.perServing, 'access', _12 => _12.kcal]), () => ( recipe.kcal))} kcal`]);
  if (options.advanced) {
    section("Técnicas críticas", recipe.keyPoints.criticalTechniques);
    section("Errores comunes", recipe.keyPoints.commonMistakes);
    section("Cómo saber que está listo", recipe.keyPoints.howToKnowItIsDone);
    section("Variaciones", recipe.variations);
    if (recipe.nutritionAnalysis) {
      const n = recipe.nutritionAnalysis;
      const p = n.perServing;
      section("Análisis nutricional", [`Por ración: ${p.kcal} kcal; ${p.proteinGrams} g proteína; ${p.carbsGrams} g hidratos; ${p.fatGrams} g grasa; ${p.fiberGrams} g fibra; ${p.sugarGrams} g azúcar; ${p.sodiumMilligrams} mg sodio.`, n.macroBalance, ...n.highlights, ...n.cautions, n.disclaimer].filter(Boolean));
    }
  }
  if (recipe.notes) section("Notas", [recipe.notes]);
  section("Créditos de imágenes", [...credits]);
  if (missing) section("Apoyos visuales", ["Algunos pictogramas no están disponibles. Se conserva la receta escrita."]);
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); font(9, muted);
    doc.text(`NotCooked · ${page} / ${pages}`, width - margin, height - 19, { align: "right" });
  }
}
