import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, ChefHat, Flame, Loader2, Sparkles, Timer, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { profileService } from "@/services/profileService";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { cn } from "@/lib/utils";
import { tutorialRecipeCache } from "./tutorialRecipeCache";

const generationStages = ["Leyendo tu petición", "Buscando receta en cache", "Preparando pasos guiados"] as const;

function RecipePromptCard({ isGenerating, activeStage }: { isGenerating: boolean; activeStage: number }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-background p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground shadow-elegant">
            <Wand2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-muted-foreground">Generador de recetas</p>
            <p className="font-extrabold">Petición del tutorial</p>
          </div>
        </div>
        <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          Demo
        </span>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-sm font-semibold text-muted-foreground">Plato deseado</p>
        <p className="mt-1 text-xl font-extrabold">Arroz con pollo fácil</p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          La receta está preparada para aprender el flujo: revisar ingredientes, abrir los pasos y entrar en modo cocina.
        </p>
      </div>

      <div className="mt-4 grid gap-2">
        {generationStages.map((stage, index) => {
          const done = isGenerating ? index < activeStage : false;
          const active = isGenerating && index === activeStage;
          return (
            <div
              key={stage}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors",
                active || done ? "border-primary/30 bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground",
              )}
            >
              <span className={cn("grid h-6 w-6 place-items-center rounded-full", done ? "bg-accent text-accent-foreground" : "bg-secondary text-primary")}>
                {done ? <CheckCircle2 className="h-4 w-4" /> : active ? <Loader2 className="h-4 w-4 animate-spin" /> : index + 1}
              </span>
              {stage}
            </div>
          );
        })}
      </div>

      <motion.span
        aria-hidden
        className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/12"
        animate={{ scale: [1, 1.08, 1], opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

function RecipeOutcomeCard({ visible }: { visible: boolean }) {
  return (
    <motion.div
      initial={false}
      animate={visible ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0.7, y: 4, scale: 0.99 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex items-start gap-3">
        <span className={cn("grid h-10 w-10 place-items-center rounded-xl", visible ? "bg-accent text-accent-foreground" : "bg-secondary text-primary")}>
          {visible ? <CheckCircle2 className="h-5 w-5" /> : <Timer className="h-5 w-5" />}
        </span>
        <div>
          <p className="font-extrabold">{visible ? "Receta lista" : "Qué verás después"}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {visible
              ? "Abriremos la receta de arroz con pollo ya cargada para que puedas explorar la pantalla real."
              : "Ingredientes, presupuesto, pasos con temporizador y botón para empezar a cocinar."}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export function InteractiveTutorial() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const hasCompletedOnboarding = useAuthStore((state) => state.hasCompletedOnboarding);
  const setProfile = useAuthStore((state) => state.setProfile);
  const setHasCompletedOnboarding = useAuthStore((state) => state.setHasCompletedOnboarding);
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const shouldReduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [recipeReady, setRecipeReady] = useState(false);

  const storageKey = useMemo(() => (user ? `notcooked-onboarding-${user.uid}` : ""), [user]);

  useEffect(() => {
    if (!user || hasCompletedOnboarding || !storageKey) return;
    if (localStorage.getItem(storageKey) === "done") return;
    setOpen(true);
  }, [user, hasCompletedOnboarding, storageKey]);

  const markCompleted = async () => {
    if (storageKey) localStorage.setItem(storageKey, "done");
    setOpen(false);
    setHasCompletedOnboarding(true);

    if (!user || !profile) return;
    try {
      const updated = await profileService.completeOnboarding(user.uid, profile.preferences);
      if (updated) setProfile(updated);
    } catch (error) {
      console.error("No se pudo marcar el tutorial como completado", error);
    }
  };

  const generateTutorialRecipe = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setRecipeReady(false);

    for (let index = 0; index < generationStages.length; index += 1) {
      setActiveStage(index);
      await new Promise((resolve) => {
        setTimeout(resolve, shouldReduceMotion ? 80 : 520);
      });
    }

    const recipe = tutorialRecipeCache.getArrozConPollo();
    setRecipe(recipe);
    setRecipeReady(true);

    await new Promise((resolve) => {
      setTimeout(resolve, shouldReduceMotion ? 80 : 520);
    });

    await markCompleted();
    navigate("/recipe");
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-foreground/35 p-3 backdrop-blur-sm sm:items-center sm:justify-center sm:p-6">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="interactive-tutorial-title"
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.98 }}
        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: shouldReduceMotion ? 0.12 : 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-3xl rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
              <Sparkles className="h-4 w-4" />
              Tutorial interactivo
            </div>
            <h2 id="interactive-tutorial-title" className="text-2xl">Genera tu primera receta</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Vamos a crear una receta de ejemplo sin gastar IA. Simulamos la generación y cargamos una receta fija desde cache para que aprendas el flujo real.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={markCompleted} aria-label="Cerrar tutorial" disabled={isGenerating}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_260px]">
          <RecipePromptCard isGenerating={isGenerating} activeStage={activeStage} />

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="mb-2 flex items-center gap-2 font-extrabold">
                  <ChefHat className="h-5 w-5 text-primary" />
                  Tu objetivo
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  Pulsa generar, espera la carga y mira cómo NotCooked abre una receta completa lista para cocinar.
                </p>
              </div>
              <RecipeOutcomeCard visible={recipeReady} />
            </div>

            <div className="space-y-3">
              <Button
                type="button"
                className="h-12 w-full bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={generateTutorialRecipe}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Generando...
                  </>
                ) : (
                  <>
                    <Flame className="mr-2 h-5 w-5" />
                    Generar arroz con pollo
                  </>
                )}
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={markCompleted} disabled={isGenerating}>
                Saltar tutorial
              </Button>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
