import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Crown,
  Layers,
  Loader2,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { profileService } from "@/services/profileService";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { tutorialRecipeCache } from "@/features/onboarding/tutorialRecipeCache";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n/LanguageProvider";

type TutorialMode = "free" | "premium";

type TutorialStep = {
  title: string;
  description: string;
  detail: string;
  route: string;
  action: string;
  icon: LucideIcon;
  premiumOnly?: boolean;
  loadTutorialRecipe?: boolean;
  startsGuidedFlow?: boolean;
};

const freeSteps: TutorialStep[] = [
  {
    title: "Generar receta",
    description: "Escribe un plato o ingredientes y NotCooked crea una receta guiada.",
    detail: "En la práctica te pediremos escribir arroz con pollo y cargaremos esa receta desde cache, sin gastar IA.",
    route: "/generate?tutorial=recipe",
    action: "Practicar con arroz con pollo",
    icon: Sparkles,
    startsGuidedFlow: true,
  },
  {
    title: "Modo cocinar",
    description: "Sigue una receta paso a paso con progreso, temporizadores y botón para terminar de cocinar.",
    detail: "Para enseñarlo sin depender de IA, cargaremos el arroz con pollo del tutorial y abriremos directamente el modo cocinar.",
    route: "/generate?tutorial=recipe",
    action: "Abrir tutorial de cocina",
    icon: ChefHat,
    startsGuidedFlow: true,
  },
  {
    title: "Importar receta",
    description: "Pega una URL, texto o foto y conviértela en pasos claros para cocinar.",
    detail: "Importar y generar comparten el mismo límite gratuito: 4 recetas al día en total.",
    route: "/import?tutorial=import",
    action: "Abrir importador",
    icon: Upload,
    startsGuidedFlow: true,
  },
  {
    title: "Lista de compra",
    description: "Agrupa ingredientes y márcalos cuando hagas la compra.",
    detail: "La lista de compra es gratuita y se alimenta de recetas guardadas, importadas o generadas.",
    route: "/shopping-list",
    action: "Ver compra",
    icon: ShoppingBasket,
  },
];

const premiumSteps: TutorialStep[] = [
  ...freeSteps,
  {
    title: "Qué hay en mi nevera",
    description: "Genera ideas usando lo que ya tienes en casa.",
    detail: "Premium desbloquea el modo nevera completo para aprovechar ingredientes sin límite gratuito.",
    route: "/fridge",
    action: "Abrir nevera",
    icon: Refrigerator,
    premiumOnly: true,
  },
  {
    title: "Plan semanal",
    description: "Organiza recetas guardadas por día y comida.",
    detail: "Úsalo cuando quieras planificar varios días sin rehacer decisiones cada vez.",
    route: "/planner",
    action: "Abrir planner",
    icon: CalendarDays,
    premiumOnly: true,
  },
  {
    title: "Batch cooking",
    description: "Prepara varias comidas en una sola sesión ordenada.",
    detail: "Premium crea una estrategia de cocinado por lotes con tiempos e ingredientes compartidos.",
    route: "/batch-cooking",
    action: "Abrir batch cooking",
    icon: Layers,
    premiumOnly: true,
  },
];

const englishStepCopy: Record<string, Pick<TutorialStep, "title" | "description" | "detail" | "action">> = {
  "Generar receta": { title: "Generate recipe", description: "Enter a dish or ingredients and NotCooked creates a guided recipe.", detail: "You will practice with chicken and rice from the cache without using AI credits.", action: "Practice with chicken and rice" },
  "Modo cocinar": { title: "Cook mode", description: "Follow a recipe step by step with progress, timers, and a finish button.", detail: "We will load the tutorial recipe and open cook mode directly.", action: "Open cooking tutorial" },
  "Importar receta": { title: "Import recipe", description: "Paste a URL, text, or photo and turn it into clear cooking steps.", detail: "Importing and generating share the same free limit: 4 recipes per day in total.", action: "Open importer" },
  "Lista de compra": { title: "Shopping list", description: "Group ingredients and check them off while shopping.", detail: "The shopping list is free and uses your saved, imported, or generated recipes.", action: "View shopping list" },
  "Qué hay en mi nevera": { title: "What's in my fridge", description: "Generate ideas from ingredients you already have.", detail: "Premium unlocks the full fridge mode with no free limit.", action: "Open fridge" },
  "Plan semanal": { title: "Weekly plan", description: "Organize saved recipes by day and meal.", detail: "Use it to plan several days without repeating decisions.", action: "Open planner" },
  "Batch cooking": { title: "Batch cooking", description: "Prepare several meals in one organized session.", detail: "Premium creates a batch cooking strategy with shared timings and ingredients.", action: "Open batch cooking" },
};

function tutorialStorageKey(userId: string, mode: TutorialMode) {
  return `notcooked-${mode}-tutorial-${userId}`;
}

export function InteractiveTutorial() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const isPremium = useAuthStore((state) => state.isPremium);
  const hasCompletedOnboarding = useAuthStore((state) => state.hasCompletedOnboarding);
  const setProfile = useAuthStore((state) => state.setProfile);
  const setHasCompletedOnboarding = useAuthStore((state) => state.setHasCompletedOnboarding);
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const shouldReduceMotion = useReducedMotion();
  const { language, text } = useTranslation();
  const [mode, setMode] = useState<TutorialMode | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  const premiumTutorialCompleted = profile?.preferences?.premiumTutorialCompleted === true;
  const sourceSteps = mode === "premium" ? premiumSteps : freeSteps;
  const steps = language === "es" ? sourceSteps : sourceSteps.map((step) => ({ ...step, ...englishStepCopy[step.title] }));
  const activeStep = steps[Math.min(activeIndex, steps.length - 1)];

  const pendingMode = useMemo<TutorialMode | null>(() => {
    if (!user || !profile) return null;
    if (isPremium && !premiumTutorialCompleted) return "premium";
    if (!hasCompletedOnboarding) return "free";
    return null;
  }, [hasCompletedOnboarding, isPremium, premiumTutorialCompleted, profile, user]);

  useEffect(() => {
    if (!user || !pendingMode) return;
    const storageKey = tutorialStorageKey(user.uid, pendingMode);
    if (localStorage.getItem(storageKey) === "done") return;
    setMode(pendingMode);
    setActiveIndex(0);
  }, [pendingMode, user]);

  const markCompleted = async (targetMode: TutorialMode = mode ?? "free") => {
    if (!user || !profile) {
      setMode(null);
      return;
    }

    localStorage.setItem(tutorialStorageKey(user.uid, targetMode), "done");
    setMode(null);
    if (targetMode === "free") setHasCompletedOnboarding(true);
    setSaving(true);

    try {
      const updated = targetMode === "premium"
        ? await profileService.completePremiumTutorial(user.uid, profile.preferences)
        : await profileService.completeAppTutorial(user.uid, profile.preferences);
      if (updated) setProfile(updated);
    } catch (error) {
      console.error("No se pudo marcar el tutorial como completado", error);
    } finally {
      setSaving(false);
    }
  };

  const openStep = async () => {
    if (!activeStep || !mode) return;
    if (activeStep.loadTutorialRecipe) {
      setRecipe(tutorialRecipeCache.getArrozConPollo());
    }
    if (activeStep.startsGuidedFlow && user) {
      localStorage.setItem(tutorialStorageKey(user.uid, mode), "done");
      setMode(null);
    } else {
      await markCompleted(mode);
    }
    navigate(activeStep.route);
  };

  if (!mode || !activeStep) return null;

  const Icon = activeStep.icon;
  const isLastStep = activeIndex === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-foreground/35 p-3 backdrop-blur-sm sm:items-center sm:justify-center sm:p-6">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="interactive-tutorial-title"
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.98 }}
        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: shouldReduceMotion ? 0.12 : 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
              {mode === "premium" ? <Crown className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {mode === "premium" ? text("Premium tutorial", "Tutorial Premium") : text("Getting-started tutorial", "Tutorial inicial")}
            </div>
            <h2 id="interactive-tutorial-title" className="text-2xl font-black">
              {mode === "premium" ? text("All modes unlocked", "Todos los modos desbloqueados") : text("Start with the main modes", "Empieza con los modos principales")}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {mode === "premium"
                ? text("Explore the main features before cooking. You can open any mode whenever you like.", "Recorre las funciones principales antes de cocinar. Puedes abrir cualquier modo cuando quieras.")
                : text("As a free user, you can generate or import up to 4 recipes per day in total. You will also learn step-by-step cooking and how to use your shopping list.", "Como usuario gratuito puedes generar o importar hasta 4 recetas al día en total. También aprenderás a cocinar paso a paso una receta de ejemplo y a usar tu lista de compra.")}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => markCompleted(mode)}
            aria-label={text("Close tutorial", "Cerrar tutorial")}
            disabled={saving}
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <X className="h-5 w-5" />}
          </Button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
          <nav className="grid gap-2 lg:block lg:space-y-2" aria-label={text("Tutorial steps", "Pasos del tutorial")}>
            {steps.map((step, index) => {
              const StepIcon = step.icon;
              const active = index === activeIndex;
              return (
                <button
                  key={step.title}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    "motion-press flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left",
                    active ? "border-primary bg-primary/10 text-foreground shadow-soft" : "border-border bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", active ? "bg-primary text-primary-foreground" : "bg-secondary text-primary")}>
                    <StepIcon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-black">{step.title}</span>
                    {step.premiumOnly ? <span className="text-xs font-bold text-primary">Premium</span> : null}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="relative overflow-hidden rounded-2xl border border-border bg-background p-5">
            <div className="relative z-10 grid gap-5 md:grid-cols-[minmax(0,1fr)_220px] md:items-start">
              <div>
                <span className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-elegant">
                  <Icon className="h-7 w-7" />
                </span>
                <p className="mb-2 text-sm font-black text-primary">
                  {text("Step", "Paso")} {activeIndex + 1} {text("of", "de")} {steps.length}
                </p>
                <h3 className="text-3xl font-black leading-tight">{activeStep.title}</h3>
                <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">{activeStep.description}</p>
                <div className="tutorial-callout mt-5 rounded-2xl border border-primary/25 bg-card px-4 py-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    <p className="text-sm leading-6 text-muted-foreground">{activeStep.detail}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4">
                <BookOpenCheck className="mb-3 h-6 w-6 text-primary" />
                <p className="font-black">{text("What you will learn", "Qué aprenderás")}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {text("Where the mode is, when to use it, and which limit applies before opening the real screen.", "Dónde está el modo, cuándo usarlo y qué límite aplica antes de abrir la pantalla real.")}
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveIndex((value) => Math.max(0, value - 1))}
                  disabled={activeIndex === 0}
                >
                  {text("Back", "Atrás")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveIndex((value) => Math.min(steps.length - 1, value + 1))}
                  disabled={isLastStep}
                >
                  {text("Next", "Siguiente")}
                </Button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="button" variant="ghost" onClick={() => markCompleted(mode)} disabled={saving}>
                  {text("Finish tutorial", "Finalizar tutorial")}
                </Button>
                <Button type="button" onClick={openStep} disabled={saving} className="bg-primary font-black text-primary-foreground hover:bg-primary/90">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
                  {activeStep.action}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
