import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useRecipeStore } from "../recipe-view/recipeStore";
import { EmptyState } from "@/components/EmptyState";
import { TimerControls } from "./TimerControls";

export default function CookModePage() {
  const recipe = useRecipeStore((s) => s.current);
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);

  if (!recipe || !recipe.steps.length) {
    return <EmptyState title="Sin pasos" description="Genera una receta primero." />;
  }

  const step = recipe.steps[idx];
  const total = recipe.steps.length;
  const progress = ((idx + 1) / total) * 100;

  return (
    <div className="min-h-[calc(100vh-100px)]">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Button variant="ghost" onClick={() => navigate(-1)}><X className="mr-2 h-4 w-4" />Salir</Button>
        <div className="flex-1">
          <p className="mb-1 text-center text-sm text-muted-foreground">Paso {idx + 1} de {total}</p>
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
          className="glass mx-auto max-w-2xl rounded-3xl p-8 sm:p-12"
        >
          <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl gradient-primary text-xl font-bold text-primary-foreground shadow-elegant">{idx + 1}</div>
          <p className="mb-6 text-2xl leading-relaxed">{step.text}</p>
          {step.stepIngredients && step.stepIngredients.length > 0 && (
            <div className="mb-6 rounded-2xl border border-border bg-card/60 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ingredientes de este paso</p>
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