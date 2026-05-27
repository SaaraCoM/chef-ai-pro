import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, X, ListChecks, Loader2, ImageIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useRecipeStore } from "../recipe-view/recipeStore";
import { EmptyState } from "@/components/EmptyState";
import { TimerControls } from "./TimerControls";
import { recipeImageService } from "@/services/recipeImageService";

export default function CookModePage() {
  const recipe = useRecipeStore((s) => s.current);
  const patch = useRecipeStore((s) => s.patch);
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const [imgLoading, setImgLoading] = useState(false);
  const requested = useRef<Set<number>>(new Set());

  if (!recipe || !recipe.steps.length) {
    return <EmptyState title="Sin pasos" description="Genera una receta primero." />;
  }

  // Slide 0 is the intro; slides 1..N map to recipe.steps
  const total = recipe.steps.length + 1;
  const progress = ((idx + 1) / total) * 100;
  const isIntro = idx === 0;
  const stepIdx = idx - 1;
  const step = !isIntro ? recipe.steps[stepIdx] : null;

  // Lazily request the step image when a step slide becomes active
  useEffect(() => {
    if (isIntro || !step) return;
    if (step.imageUrl) return;
    if (requested.current.has(stepIdx)) return;
    requested.current.add(stepIdx);
    setImgLoading(true);
    recipeImageService.forStep(recipe, step, stepIdx).then((url) => {
      if (!url) return;
      const steps = recipe.steps.map((s, i) => (i === stepIdx ? { ...s, imageUrl: url } : s));
      patch({ steps });
    }).finally(() => setImgLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  return (
    <div className="min-h-[calc(100vh-100px)]">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Button variant="ghost" onClick={() => navigate(-1)}><X className="mr-2 h-4 w-4" />Salir</Button>
        <div className="flex-1">
          <p className="mb-1 text-center text-sm text-muted-foreground">
            {isIntro ? "Antes de empezar" : `Paso ${stepIdx + 1} de ${recipe.steps.length}`}
          </p>
          <Progress value={progress} className="h-2" />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={idx}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.25 }}
          className="glass mx-auto max-w-2xl overflow-hidden rounded-3xl p-8 sm:p-12"
        >
          {isIntro ? (
            <IntroSlide recipe={recipe} />
          ) : step ? (
            <>
              <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl gradient-primary text-xl font-bold text-primary-foreground shadow-elegant">{stepIdx + 1}</div>
              <p className="mb-6 text-2xl leading-relaxed">{step.text}</p>

              <div className="mb-6 overflow-hidden rounded-2xl border border-border bg-card/60">
                {step.imageUrl ? (
                  <img src={step.imageUrl} alt={`Paso ${stepIdx + 1}`} className="h-56 w-full object-cover sm:h-64 animate-fade-in" />
                ) : (
                  <div className="flex h-40 items-center justify-center text-muted-foreground">
                    {imgLoading ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generando imagen del paso…</>
                    ) : (
                      <><ImageIcon className="mr-2 h-4 w-4" /> Imagen no disponible</>
                    )}
                  </div>
                )}
              </div>

              {step.stepIngredients && step.stepIngredients.length > 0 && (
                <div className="mb-6 rounded-2xl border border-border bg-card/60 p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ingredientes exactos de este paso</p>
                  <ul className="space-y-1 text-base">
                    {step.stepIngredients.map((it, i) => (
                      <li key={i} className="flex gap-2"><span className="text-primary">•</span>{it}</li>
                    ))}
                  </ul>
                </div>
              )}
              {step.visualCue && <p className="mb-6 text-muted-foreground">👁 {step.visualCue}</p>}
              {step.timerSeconds > 0 && (
                <div className="mb-2"><TimerControls seconds={step.timerSeconds} /></div>
              )}
            </>
          ) : null}
        </motion.div>
      </AnimatePresence>

      <div className="mt-8 flex justify-center gap-3">
        <Button variant="outline" disabled={idx === 0} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
          <ArrowLeft className="mr-2 h-4 w-4" />Anterior
        </Button>
        <Button disabled={idx >= total - 1} onClick={() => setIdx((i) => Math.min(total - 1, i + 1))} className="gradient-primary text-primary-foreground">
          Siguiente<ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function IntroSlide({ recipe }: { recipe: NonNullable<ReturnType<typeof useRecipeStore.getState>["current"]> }) {
  return (
    <div>
      <div className="mb-4 inline-flex items-center gap-2 rounded-2xl bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
        <ListChecks className="h-4 w-4" /> Antes de empezar
      </div>
      <h2 className="mb-2 text-2xl font-bold sm:text-3xl">{recipe.title}</h2>
      <p className="mb-6 text-muted-foreground">Esto es lo que vas a necesitar:</p>

      {recipe.imageUrl && (
        <img src={recipe.imageUrl} alt={recipe.title} className="mb-6 h-48 w-full rounded-2xl object-cover sm:h-56" />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ingredientes</p>
          <ul className="space-y-1 text-sm">
            {recipe.ingredients.map((it, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-primary">•</span>
                <span><strong>{it.quantity ? `${it.quantity} ${it.unit}`.trim() : ""}</strong> {it.name}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-border bg-card/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Utensilios</p>
          {recipe.tools.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay utensilios específicos.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {recipe.tools.map((t, i) => (
                <li key={i} className="flex gap-2"><span className="text-primary">•</span>{t.name}{t.alternative ? <span className="text-muted-foreground"> (alt: {t.alternative})</span> : null}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}