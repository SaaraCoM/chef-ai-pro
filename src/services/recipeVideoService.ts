import type { Recipe } from "../models/recipe";

export interface VideoScene {
  stepIndex: number;
  page: number;
  lines: string[];
  durationMs: number;
}

export function videoMimeType(): string | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined"
    || !HTMLCanvasElement.prototype.captureStream) return null;
  return ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/mp4", "video/webm"]
    .find(type => MediaRecorder.isTypeSupported(type)) ?? null;
}

export function wrapVideoText(text: string, measure: (text: string) => number, width = 520): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= width) { line = candidate; continue; }
    if (line) lines.push(line);
    line = "";
    // Even long unbroken words must remain visible rather than overflow the frame.
    for (const char of word) {
      if (line && measure(line + char) > width) { lines.push(line); line = ""; }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function buildVideoScenes(recipe: Recipe, measure: (text: string) => number): VideoScene[] {
  return recipe.steps.flatMap((step, stepIndex) => {
    const lines = wrapVideoText(step.instruction || step.text, measure);
    const scenes: VideoScene[] = [];
    for (let i = 0; i < lines.length; i += 8) {
      const pageLines = lines.slice(i, i + 8);
      const words = pageLines.join(" ").split(/\s+/).length;
      scenes.push({ stepIndex, page: i / 8 + 1, lines: pageLines, durationMs: Math.max(6000, Math.ceil(words / 2.5) * 1000) });
    }
    return scenes;
  });
}

function loadImage(url: string, signal: AbortSignal): Promise<HTMLImageElement> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const cleanup = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); image.onload = null; image.onerror = null; };
    const fail = (error: unknown) => { cleanup(); image.src = ""; reject(error); };
    const abort = () => fail(signal.reason);
    const timer = setTimeout(() => fail(new Error("Una imagen ha tardado demasiado en cargar. Reintenta el vídeo.")), 15000);
    signal.addEventListener("abort", abort, { once: true });
    image.onload = () => { cleanup(); resolve(image); };
    image.onerror = () => fail(new Error("No se puede usar una de las imágenes en el vídeo. Revisa su acceso e inténtalo de nuevo."));
    image.src = url;
  });
}

export async function renderRecipeVideo(
  recipe: Recipe,
  imageUrls: string[],
  signal: AbortSignal,
  onProgress: (percent: number) => void,
): Promise<{ blob: Blob; extension: "webm" | "mp4"; durationSeconds: number }> {
  signal.throwIfAborted();
  const mimeType = videoMimeType();
  if (!mimeType) throw new Error("Este navegador no permite exportar vídeo. Prueba con una versión reciente de Chrome, Edge o Safari.");
  if (!recipe.steps.length || imageUrls.length !== recipe.steps.length || imageUrls.some(url => !url)) {
    throw new Error("El vídeo necesita una imagen para cada paso.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se ha podido preparar el vídeo en este navegador.");
  ctx.font = "28px sans-serif";
  const scenes = buildVideoScenes(recipe, text => ctx.measureText(text).width);
  if (!scenes.length) throw new Error("La receta no contiene instrucciones para el vídeo.");
  const images: HTMLImageElement[] = [];
  for (const url of imageUrls) images.push(await loadImage(url, signal));
  signal.throwIfAborted();
  const draw = (scene: VideoScene, fraction: number) => {
    ctx.fillStyle = "#faf9f6";
    ctx.fillRect(0, 0, 1280, 720);
    const img = images[scene.stepIndex];
    // Contain the photograph so utensils and the action are never cropped away.
    const scale = Math.min(640 / img.naturalWidth, 580 / img.naturalHeight);
    const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
    ctx.drawImage(img, 24 + (640 - width) / 2, 74 + (580 - height) / 2, width, height);
    ctx.fillStyle = "#232323";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(recipe.title, 24, 42, 1200);
    ctx.fillStyle = "#b84413";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(`Paso ${scene.stepIndex + 1} de ${recipe.steps.length}${scene.page > 1 ? " · continuación" : ""}`, 704, 110);
    ctx.fillStyle = "#232323";
    ctx.font = "28px sans-serif";
    scene.lines.forEach((line, i) => ctx.fillText(line, 704, 180 + i * 44));
    ctx.font = "18px sans-serif";
    ctx.fillText("Vídeo ilustrado · Sigue los tiempos de la receta", 704, 620, 530);
    ctx.fillStyle = "#dedbd5";
    ctx.fillRect(24, 680, 1232, 6);
    ctx.fillStyle = "#e65b23";
    ctx.fillRect(24, 680, 1232 * fraction, 6);
  };
  draw(scenes[0], 0);
  // Throws on images without CORS permission before recording can create a blank file.
  ctx.getImageData(0, 0, 1, 1);
  const stream = canvas.captureStream(10);
  const totalMs = scenes.reduce((sum, scene) => sum + scene.durationMs, 0);
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_000_000 });
    const chunks: Blob[] = [];
    const blob = await new Promise<Blob>((resolve, reject) => {
      let timer: ReturnType<typeof setInterval> | undefined;
      let stopTimeout: ReturnType<typeof setTimeout> | undefined;
      let settled = false;
      const cleanup = () => {
        clearInterval(timer); timer = undefined;
        clearTimeout(stopTimeout);
        signal.removeEventListener("abort", abort);
        document.removeEventListener("visibilitychange", visibility);
      };
      const fail = (error: unknown) => {
        if (settled) return;
        settled = true; cleanup();
        if (recorder.state !== "inactive") recorder.stop();
        reject(error);
      };
      const abort = () => fail(signal.reason);
      const visibility = () => {
        if (document.hidden) fail(new Error("El montaje se ha detenido al ocultar la página. Mantén esta pestaña visible y reintenta."));
      };
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => fail(new Error("El navegador no ha podido grabar el vídeo. Reinténtalo."));
      recorder.onstop = () => {
        if (settled) return;
        settled = true; cleanup();
        const result = new Blob(chunks, { type: recorder.mimeType || mimeType });
        if (!result.size) reject(new Error("El vídeo está vacío. Reinténtalo."));
        else resolve(result);
      };
      signal.addEventListener("abort", abort, { once: true });
      document.addEventListener("visibilitychange", visibility);
      if (signal.aborted) { abort(); return; }
      if (document.hidden) { visibility(); return; }
      try { recorder.start(1000); } catch (error) { fail(error); return; }
      const started = performance.now();
      let lastPercent = -1;
      timer = setInterval(() => {
        try {
          const elapsed = Math.min(performance.now() - started, totalMs);
          let offset = 0;
          const scene = scenes.find(item => { offset += item.durationMs; return elapsed < offset; }) ?? scenes[scenes.length - 1];
          draw(scene, elapsed / totalMs);
          const percent = Math.floor(elapsed / totalMs * 100);
          if (percent !== lastPercent) { onProgress(percent); lastPercent = percent; }
          if (elapsed >= totalMs) {
            clearInterval(timer);
            stopTimeout = setTimeout(() => fail(new Error("El navegador no ha terminado de guardar el vídeo.")), 10000);
            recorder.stop();
          }
        } catch (error) { fail(error); }
      }, 100);
    });
    return { blob, extension: blob.type.includes("mp4") ? "mp4" : "webm", durationSeconds: totalMs / 1000 };
  } finally {
    stream.getTracks().forEach(track => track.stop());
    images.forEach(img => { img.src = ""; });
    canvas.width = 0; canvas.height = 0;
  }
}
