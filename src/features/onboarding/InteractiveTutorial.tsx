import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChefHat, CheckCircle2, Flame, ShoppingBasket, Sparkles, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { profileService } from "@/services/profileService";
import { useAuthStore } from "@/features/auth/authStore";
import { cn } from "@/lib/utils";

const steps = [
  {
    icon: Wand2,
    title: "Crea tu primera receta",
    body: "Empieza en Generar receta. Puedes pedir un plato o escribir lo que tienes en casa.",
    accent: "bg-primary text-primary-foreground",
  },
  {
    icon: ChefHat,
    title: "Cocina paso a paso",
    body: "Cuando abras una receta, entra en modo cocina para seguir tiempos, pistas visuales y acciones claras.",
    accent: "bg-foreground text-background",
  },
  {
    icon: ShoppingBasket,
    title: "Convierte recetas en compra",
    body: "Desde cualquier receta puedes crear una lista de la compra limpia, editable y lista para usar.",
    accent: "bg-accent text-accent-foreground",
  },
  {
    icon: CheckCircle2,
    title: "Guarda lo que funciona",
    body: "Guarda tus recetas favoritas y vuelve a ellas cuando quieras repetir un plato.",
    accent: "bg-secondary text-primary",
  },
] as const;

function TutorialPreview({ step }: { step: number }) {
  const active = steps[step];
  const Icon = active.icon;

  return (
    <div className="relative min-h-[190px] overflow-hidden rounded-2xl border border-border bg-background p-4">
      <motion.div
        key={active.title}
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-10 h-full"
      >
        <div className="flex items-center gap-3">
          <span className={cn("grid h-12 w-12 place-items-center rounded-2xl shadow-elegant", active.accent)}>
            <Icon className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-muted-foreground">Paso {step + 1} de {steps.length}</p>
            <p className="truncate text-lg font-extrabold">{active.title}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-3">
          <div className="h-3 w-5/6 rounded-full bg-primary/20" />
          <div className="h-3 w-2/3 rounded-full bg-border" />
          <div className="mt-2 grid grid-cols-3 gap-2">
            {steps.map((item, index) => (
              <motion.span
                key={item.title}
                animate={{ y: index === step ? -5 : 0, opacity: index === step ? 1 : 0.42 }}
                className={cn("h-16 rounded-xl border", index === step ? "border-primary bg-primary/10" : "border-border bg-card")}
              />
            ))}
          </div>
        </div>
      </motion.div>

      <motion.span
        aria-hidden
        className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-primary/12"
        animate={{ scale: [1, 1.08, 1], opacity: [0.65, 1, 0.65] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.span
        aria-hidden
        className="absolute bottom-5 right-7 grid h-10 w-10 place-items-center rounded-full bg-card text-primary shadow-soft"
        animate={{ y: [0, -7, 0], rotate: [0, 4, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
      >
        <Flame className="h-5 w-5" />
      </motion.span>
    </div>
  );
}

export function InteractiveTutorial() {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const hasCompletedOnboarding = useAuthStore((state) => state.hasCompletedOnboarding);
  const setProfile = useAuthStore((state) => state.setProfile);
  const setHasCompletedOnboarding = useAuthStore((state) => state.setHasCompletedOnboarding);
  const shouldReduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  const storageKey = useMemo(() => (user ? `notcooked-onboarding-${user.uid}` : ""), [user]);

  useEffect(() => {
    if (!user || hasCompletedOnboarding || !storageKey) return;
    if (localStorage.getItem(storageKey) === "done") return;
    setOpen(true);
  }, [user, hasCompletedOnboarding, storageKey]);

  const complete = async () => {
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

  if (!open) return null;

  const current = steps[step];

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-foreground/35 p-3 backdrop-blur-sm sm:items-center sm:justify-center sm:p-6">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="interactive-tutorial-title"
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.98 }}
        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: shouldReduceMotion ? 0.12 : 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-2xl rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
              <Sparkles className="h-4 w-4" />
              Primeros pasos
            </div>
            <h2 id="interactive-tutorial-title" className="text-2xl">Aprende NotCooked en un minuto</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Un recorrido corto por las acciones que te llevan antes a una receta útil.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={complete} aria-label="Cerrar tutorial">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_220px]">
          <TutorialPreview step={step} />

          <div className="flex flex-col justify-between gap-5">
            <motion.div
              key={current.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <p className="mb-2 text-lg font-extrabold">{current.title}</p>
              <p className="text-sm leading-6 text-muted-foreground">{current.body}</p>
            </motion.div>

            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2" aria-hidden>
                {steps.map((item, index) => (
                  <span key={item.title} className={cn("h-2 rounded-full", index <= step ? "bg-primary" : "bg-border")} />
                ))}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={complete}>
                  Saltar
                </Button>
                <Button
                  type="button"
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => {
                    if (step >= steps.length - 1) {
                      complete();
                      return;
                    }
                    setStep((currentStep) => currentStep + 1);
                  }}
                >
                  {step >= steps.length - 1 ? "Empezar" : "Siguiente"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
