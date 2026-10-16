import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Film, Loader2 } from "lucide-react";
import type { Recipe } from "@/models/recipe";
import { Button } from "@/components/ui/button";
import { recipeImageService } from "@/services/recipeImageService";
import { buildRecipeStepPrompt } from "@/services/recipeImagePrompt";
import { formatMeasurementText, inferMeasurementUnit } from "@/services/recipeMeasurementService";
import { renderRecipeVideo, videoMimeType } from "@/services/recipeVideoService";
import { useRecipeStore } from "./recipeStore";

export function RecipeVideoCard({ recipe, disabled = false }: { recipe: Recipe; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [video, setVideo] = useState<{ url: string; extension: string } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const images = useRef(new Map<string, string>());
  const supported = videoMimeType() !== null;
  const prepared = useMemo(() => {
    const unit = recipe.displayMeasurementUnit ?? inferMeasurementUnit(recipe.ingredients);
    const scale = recipe.servings / (recipe.baseServings ?? recipe.servings);
    return { ...recipe, steps: recipe.steps.map(step => ({ ...step,
      instruction: formatMeasurementText(step.instruction || step.text, unit, "es", scale),
    })) };
  }, [recipe]);
  // Image persistence must not invalidate the video, but ingredient/step edits must.
  const contentKey = JSON.stringify([prepared.title, prepared.ingredients, prepared.tools,
    prepared.servings, prepared.steps.map(step => [step.title, step.instruction, step.stepIngredients])]);

  useEffect(() => {
    setVideo(null); setStatus(""); setError(""); setBusy(false); setProgress(0);
    images.current.clear();
    return () => { controller.current?.abort(); controller.current = null; };
  }, [contentKey]);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  async function generate() {
    if (controller.current || disabled || !supported || !prepared.steps.length) return;
    const task = new AbortController();
    controller.current = task;
    setBusy(true); setError(""); setProgress(0);
    try {
      const urls: string[] = [];
      for (const [index, step] of prepared.steps.entries()) {
        task.signal.throwIfAborted();
        setStatus(`Preparando imagen ${index + 1} de ${prepared.steps.length}…`);
        const key = buildRecipeStepPrompt(prepared, step, index);
        let url = images.current.get(key) || step.imageUrl || step.visuals?.find(visual => visual.type === "photo")?.url;
        if (!url) url = await recipeImageService.forStep(prepared, step, index, task.signal);
        task.signal.throwIfAborted();
        if (!url) throw new Error(`No se ha podido preparar la imagen del paso ${index + 1}. Reintenta cuando la generación de imágenes esté disponible.`);
        images.current.set(key, url);
        urls.push(url);
        setProgress(Math.round((index + 1) / prepared.steps.length * 50));
      }
      setStatus("Montando el vídeo. Mantén esta pestaña visible…");
      const result = await renderRecipeVideo(prepared, urls, task.signal, percent => setProgress(50 + Math.round(percent / 2)));
      task.signal.throwIfAborted();
      if (controller.current !== task) return;
      setVideo({ url: URL.createObjectURL(result.blob), extension: result.extension });
      setStatus("Vídeo listo. Descárgalo para conservarlo al salir de esta página.");
      setProgress(100);
      if (useRecipeStore.getState().current === recipe) {
        useRecipeStore.getState().patch({ steps: recipe.steps.map((step, index) => ({ ...step, imageUrl: urls[index] })) });
      }
    } catch (cause) {
      if (controller.current !== task) return;
      if (task.signal.aborted) setStatus("Generación cancelada.");
      else {
        setStatus("");
        setError(cause instanceof Error ? cause.message : "No se ha podido crear el vídeo. Reinténtalo.");
      }
    } finally {
      if (controller.current === task) { controller.current = null; setBusy(false); }
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="recipe-video-title">
      <div className="flex items-start gap-3">
        <Film className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="recipe-video-title" className="text-xl font-bold">Vídeo ilustrado</h2>
          <p className="mt-1 text-sm text-muted-foreground">Imágenes de cada paso y subtítulos completos. Sin sonido ni movimiento real de las acciones.</p>
        </div>
      </div>
      {!video && <p className="text-sm text-muted-foreground">Se reutilizan las fotos disponibles y se generan las que faltan. El montaje tarda aproximadamente lo que dura el vídeo; mantén esta pestaña visible.</p>}
      {!supported && <p role="status" className="text-sm">Este navegador no permite exportar vídeo. Prueba con una versión reciente de Chrome, Edge o Safari.</p>}
      {!prepared.steps.length && <p className="text-sm">Añade pasos a la receta para crear su vídeo.</p>}
      {disabled && <p className="text-sm">El vídeo está disponible para tus propias recetas, fuera del tutorial.</p>}
      {video && <video className="aspect-video w-full rounded-xl bg-black" src={video.url} controls playsInline preload="metadata" aria-label={`Vídeo ilustrado de ${recipe.title}`} />}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void generate()} disabled={busy || !supported || disabled || !prepared.steps.length}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Film className="mr-2 h-4 w-4" aria-hidden="true" />}
          {busy ? "Preparando vídeo…" : video ? "Volver a generar vídeo" : error ? "Reintentar vídeo" : "Generar vídeo ilustrado"}
        </Button>
        {busy && <Button variant="outline" onClick={() => controller.current?.abort()}>Cancelar vídeo</Button>}
        {video && <Button asChild variant="outline"><a href={video.url} download={`receta-paso-a-paso.${video.extension}`}><Download className="mr-2 h-4 w-4" aria-hidden="true" />Descargar vídeo</a></Button>}
      </div>
      {busy && <progress className="h-2 w-full accent-primary" value={progress} max={100} aria-label="Progreso del vídeo" />}
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <details className="border-t border-border pt-3">
        <summary className="cursor-pointer rounded text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Ver pasos del vídeo</summary>
        <ol className="mt-3 space-y-3 text-sm">
          {prepared.steps.map((step, index) => <li key={index} className="break-words"><span className="font-semibold">{index + 1}. {step.title}</span><p className="mt-1 text-muted-foreground">{step.instruction}</p></li>)}
        </ol>
      </details>
    </section>
  );
}
