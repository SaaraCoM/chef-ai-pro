import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChefHat,
  Circle,
  ClipboardCheck,
  Flame,
  Gamepad2,
  Hand,
  HelpCircle,
  ListChecks,
  RotateCcw,
  Soup,
  Sparkles,
  StickyNote,
  Target,
  Thermometer,
  Timer,
  Trophy,
  Utensils,
  Volume2,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { RecipeAdjustChat } from "@/features/recipe-view/RecipeAdjustChat";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useRecipeStore } from "../recipe-view/recipeStore";
import { EmptyState } from "@/components/EmptyState";
import { TimerControls } from "./TimerControls";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import { Seo } from "@/components/Seo";

type CheckMap = Record<number, string[]>;
type NoteMap = Record<number, string>;

const gameButton = "h-12 rounded-xl text-sm font-semibold shadow-sm transition-transform active:scale-[0.98]";

export default function CookModePage() {
  const recipe = useRecipeStore((s) => s.current);
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [bowlItems, setBowlItems] = useState<CheckMap>({});
  const [checkItems, setCheckItems] = useState<CheckMap>({});
  const [notes, setNotes] = useState<NoteMap>({});
  const [handsFree, setHandsFree] = useState(false);
  const [paused, setPaused] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notice, setNotice] = useState("");

  if (!recipe || !recipe.steps.length) {
    return <EmptyState title="Sin pasos" description="Genera una receta primero." />;
  }

  const total = recipe.steps.length + 1;
  const isIntro = idx === 0;
  const stepIdx = idx - 1;
  const step = !isIntro ? recipe.steps[stepIdx] : null;
  const stepIngredients = step ? getStepIngredients(recipe, step) : [];
  const selectedBowlItems = step ? bowlItems[stepIdx] ?? [] : [];
  const checkedItems = step ? checkItems[stepIdx] ?? [] : [];
  const completionPercent = Math.round((completed.length / recipe.steps.length) * 100);
  const slideProgress = Math.round(((idx + 1) / total) * 100);
  const score = completed.length * 100 + Object.values(bowlItems).reduce((sum, items) => sum + items.length * 10, 0);
  const missingCount = Math.max(0, stepIngredients.length - selectedBowlItems.length);

  const goNext = () => {
    setNotice("");
    setHelpOpen(false);
    setIdx((current) => Math.min(total - 1, current + 1));
  };

  const goPrev = () => {
    setNotice("");
    setHelpOpen(false);
    setIdx((current) => Math.max(0, current - 1));
  };

  const toggleBowlItem = (item: string) => {
    setNotice("");
    setBowlItems((current) => {
      const selected = new Set(current[stepIdx] ?? []);
      if (selected.has(item)) selected.delete(item);
      else selected.add(item);
      return { ...current, [stepIdx]: Array.from(selected) };
    });
  };

  const addAllToBowl = () => {
    if (!step) return;
    setNotice("");
    setBowlItems((current) => ({ ...current, [stepIdx]: stepIngredients }));
  };

  const resetStep = () => {
    if (!step) return;
    setNotice("");
    setBowlItems((current) => ({ ...current, [stepIdx]: [] }));
    setCheckItems((current) => ({ ...current, [stepIdx]: [] }));
    setCompleted((current) => current.filter((item) => item !== stepIdx));
  };

  const toggleCheck = (item: string) => {
    setCheckItems((current) => {
      const selected = new Set(current[stepIdx] ?? []);
      if (selected.has(item)) selected.delete(item);
      else selected.add(item);
      return { ...current, [stepIdx]: Array.from(selected) };
    });
  };

  const markDone = () => {
    if (!step) return;
    if (stepIngredients.length > 0 && missingCount > 0) {
      setNotice(`Faltan ${missingCount} ingrediente${missingCount === 1 ? "" : "s"} en el bol.`);
      return;
    }
    setNotice("Paso completado. Buen ritmo.");
    setCompleted((current) => current.includes(stepIdx) ? current : [...current, stepIdx]);
  };

  const setCurrentNote = (value: string) => {
    setNotes((current) => ({ ...current, [stepIdx]: value }));
  };

  return (
    <div className="min-h-[calc(100vh-100px)] pb-8">
      <Seo title={`Cocinando: ${recipe.title} - NotCooked`} description="Modo cocinar gamificado con retos, checklists, bol interactivo y temporizadores." path="/cook" noIndex />

      <div className="sticky top-0 z-20 -mx-3 mb-5 border-b border-border/70 bg-background/92 px-3 py-3 backdrop-blur sm:static sm:mx-0 sm:border-none sm:bg-transparent sm:px-0">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="shrink-0">
            <X className="mr-2 h-4 w-4" />Salir
          </Button>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>{isIntro ? "Preparacion" : `Reto ${stepIdx + 1} de ${recipe.steps.length}`}</span>
              <span>{slideProgress}% de la guia</span>
            </div>
            <Progress value={slideProgress} className="h-2" />
          </div>
          <GameHud score={score} completionPercent={completionPercent} paused={paused} />
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[260px_1fr]">
        <MissionRail recipe={recipe} currentIndex={stepIdx} completed={completed} />

        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <ModeToggle active={handsFree} onClick={() => setHandsFree((value) => !value)} icon={<Hand className="h-4 w-4" />} label="Manos libres" />
              <ModeToggle active={paused} onClick={() => setPaused((value) => !value)} icon={<Volume2 className="h-4 w-4" />} label={paused ? "Reanudar" : "Pausar guia"} />
            </div>
            <div className="rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
              {completed.length}/{recipe.steps.length} pasos completados
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.22 }}
            >
              {isIntro ? (
                <IntroSlide recipe={recipe} onStart={goNext} />
              ) : step ? (
                <StepGameSlide
                  recipe={recipe}
                  step={step}
                  stepIndex={stepIdx}
                  stepIngredients={stepIngredients}
                  selectedBowlItems={selectedBowlItems}
                  checkedItems={checkedItems}
                  completed={completed.includes(stepIdx)}
                  helpOpen={helpOpen}
                  note={notes[stepIdx] ?? ""}
                  notice={notice}
                  handsFree={handsFree}
                  onToggleBowlItem={toggleBowlItem}
                  onAddAllToBowl={addAllToBowl}
                  onToggleCheck={toggleCheck}
                  onToggleHelp={() => setHelpOpen((value) => !value)}
                  onNoteChange={setCurrentNote}
                  onMarkDone={markDone}
                  onResetStep={resetStep}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>

          <div className={cn("grid gap-3 sm:grid-cols-3", handsFree && "sm:grid-cols-[1fr_1.2fr_1fr]")}>
            <Button variant="outline" disabled={idx === 0} onClick={goPrev} className={cn(gameButton, handsFree && "h-16 text-base")}>
              <ArrowLeft className="mr-2 h-4 w-4" />Anterior
            </Button>
            <Button
              disabled={isIntro}
              onClick={markDone}
              className={cn(gameButton, "gradient-primary text-primary-foreground", handsFree && "h-16 text-base")}
            >
              <BadgeCheck className="mr-2 h-5 w-5" />Hecho
            </Button>
            <Button disabled={idx >= total - 1} onClick={goNext} variant="outline" className={cn(gameButton, handsFree && "h-16 text-base")}>
              Siguiente<ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      <RecipeAdjustChat recipe={recipe} floating />
    </div>
  );
}

function GameHud({ score, completionPercent, paused }: { score: number; completionPercent: number; paused: boolean }) {
  return (
    <div className="hidden shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm sm:flex">
      <Trophy className="h-4 w-4 text-primary" />
      <span className="font-semibold tabular-nums">{score}</span>
      <span className="text-muted-foreground">pts</span>
      <span className="mx-1 h-4 w-px bg-border" />
      <span className={cn("font-medium", paused ? "text-destructive" : "text-muted-foreground")}>
        {paused ? "Pausa" : `${completionPercent}%`}
      </span>
    </div>
  );
}

function ModeToggle({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-all",
        active ? "border-primary bg-primary text-primary-foreground shadow-elegant" : "border-border bg-card hover:border-primary/40",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function IntroSlide({ recipe, onStart }: { recipe: Recipe; onStart: () => void }) {
  const prepItems = [
    `${recipe.ingredients.length} ingredientes preparados`,
    `${recipe.tools.length || 1} utensilios localizados`,
    `${recipe.steps.length} retos de cocina`,
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="border-b border-border bg-gradient-to-r from-primary/12 via-accent/10 to-primary/5 p-6 sm:p-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-xl bg-background px-3 py-2 text-sm font-semibold text-primary shadow-sm">
          <Gamepad2 className="h-4 w-4" /> Mision de cocina
        </div>
        <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">{recipe.title}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Completa cada reto, llena el bol cuando toque y confirma los puntos clave antes de avanzar.
        </p>
      </div>

      <div className="grid gap-5 p-5 sm:grid-cols-[1.1fr_0.9fr] sm:p-6">
        <div className="space-y-3">
          {prepItems.map((item, index) => (
            <div key={item} className="flex items-center gap-3 rounded-xl border border-border bg-background p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {index === 0 ? <ListChecks className="h-5 w-5" /> : index === 1 ? <Utensils className="h-5 w-5" /> : <Target className="h-5 w-5" />}
              </span>
              <span className="font-medium">{item}</span>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-primary">Reglas del juego</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Marca ingredientes para llenar el bol.</li>
            <li>Usa el temporizador cuando aparezca.</li>
            <li>Pide una pista si dudas del punto.</li>
            <li>Completa pasos para sumar puntos.</li>
          </ul>
          <Button onClick={onStart} className="mt-5 w-full gradient-primary text-primary-foreground">
            <ChefHat className="mr-2 h-4 w-4" />Empezar reto
          </Button>
        </div>
      </div>
    </div>
  );
}

function MissionRail({ recipe, currentIndex, completed }: { recipe: Recipe; currentIndex: number; completed: number[] }) {
  return (
    <aside className="hidden rounded-2xl border border-border bg-card p-4 lg:block">
      <div className="mb-4 flex items-center gap-2 font-semibold">
        <ClipboardCheck className="h-5 w-5 text-primary" /> Guia de retos
      </div>
      <div className="space-y-2">
        {recipe.steps.map((step, index) => {
          const done = completed.includes(index);
          const active = index === currentIndex;
          return (
            <div
              key={`${index}-${step.text}`}
              className={cn(
                "rounded-xl border p-3 text-sm transition-all",
                active ? "border-primary bg-primary/10" : "border-border bg-background",
                done && "border-accent/50 bg-accent/10",
              )}
            >
              <div className="flex items-start gap-2">
                {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                <div className="min-w-0">
                  <p className="line-clamp-1 font-medium">{buildStepTitle(step.text, index)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{step.timerSeconds > 0 ? `${Math.round(step.timerSeconds / 60)} min` : "Accion rapida"}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function StepGameSlide(props: {
  recipe: Recipe;
  step: RecipeStep;
  stepIndex: number;
  stepIngredients: string[];
  selectedBowlItems: string[];
  checkedItems: string[];
  completed: boolean;
  helpOpen: boolean;
  note: string;
  notice: string;
  handsFree: boolean;
  onToggleBowlItem: (item: string) => void;
  onAddAllToBowl: () => void;
  onToggleCheck: (item: string) => void;
  onToggleHelp: () => void;
  onNoteChange: (value: string) => void;
  onMarkDone: () => void;
  onResetStep: () => void;
}) {
  const {
    recipe,
    step,
    stepIndex,
    stepIngredients,
    selectedBowlItems,
    checkedItems,
    completed,
    helpOpen,
    note,
    notice,
    handsFree,
    onToggleBowlItem,
    onAddAllToBowl,
    onToggleCheck,
    onToggleHelp,
    onNoteChange,
    onMarkDone,
    onResetStep,
  } = props;
  const missingCount = Math.max(0, stepIngredients.length - selectedBowlItems.length);
  const tools = getStepTools(recipe, step);
  const nextPrep = recipe.steps[stepIndex + 1] ? getStepIngredients(recipe, recipe.steps[stepIndex + 1]).slice(0, 3) : [];

  const checklist = useMemo(() => {
    const items = ["Lei la instruccion"];
    if (tools.length > 0) items.push("Utensilio listo");
    if (step.visualCue) items.push("Punto visual revisado");
    if (step.timerSeconds > 0) items.push("Temporizador preparado");
    return items;
  }, [step.timerSeconds, step.visualCue, tools.length]);

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border bg-gradient-to-r from-primary/15 via-accent/10 to-background p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <StatusBadge completed={completed} />
            <CueBadge icon={<Timer className="h-4 w-4" />} label={step.timerSeconds > 0 ? `${Math.round(step.timerSeconds / 60)} min` : `${step.timeMinutes || 2} min aprox.`} />
            {tools.slice(0, 2).map((tool) => <CueBadge key={tool} icon={<Utensils className="h-4 w-4" />} label={tool} />)}
          </div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-primary">Reto {stepIndex + 1}</p>
          <h2 className="text-3xl font-bold leading-tight sm:text-4xl">{buildStepTitle(step.text, stepIndex)}</h2>
          <p className={cn("mt-4 max-w-3xl leading-relaxed", handsFree ? "text-2xl" : "text-xl")}>{step.text}</p>
        </div>

        <div className="grid gap-5 p-5 lg:grid-cols-[1fr_1fr]">
          <BowlChallenge
            ingredients={stepIngredients}
            selected={selectedBowlItems}
            onToggle={onToggleBowlItem}
            onAddAll={onAddAllToBowl}
          />
          <StepChecklist
            items={checklist}
            selected={checkedItems}
            onToggle={onToggleCheck}
          />
        </div>

        <div className="grid gap-5 border-t border-border p-5 lg:grid-cols-[1fr_1fr]">
          <CookingCues step={step} />
          <NextPrep items={nextPrep} />
        </div>

        {notice && (
          <div className={cn(
            "mx-5 mb-5 rounded-xl border px-4 py-3 text-sm font-medium",
            missingCount > 0 ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-accent/30 bg-accent/10 text-accent-foreground",
          )}>
            {notice}
          </div>
        )}
      </div>

      <div className="space-y-5">
        {step.timerSeconds > 0 && (
          <TimerControls
            seconds={step.timerSeconds}
            stepNumber={stepIndex + 1}
            stepLabel={step.text}
            recipeTitle={recipe.title}
          />
        )}

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <HelpCircle className="h-5 w-5 text-primary" /> Pista rapida
            </div>
            <Button variant="outline" size="sm" onClick={onToggleHelp}>
              {helpOpen ? "Ocultar" : "Ayuda"}
            </Button>
          </div>
          {helpOpen ? <HelpPanel recipe={recipe} step={step} /> : <p className="text-sm text-muted-foreground">Pulsa ayuda si no sabes como debe verse, oler o sentirse este paso.</p>}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2 font-semibold">
            <StickyNote className="h-5 w-5 text-primary" /> Nota del paso
          </div>
          <textarea
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="Ej: mi horno necesita 2 min mas..."
            className="min-h-[92px] w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none ring-primary/20 focus:ring-2"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onResetStep} className="rounded-xl">
            <RotateCcw className="mr-2 h-4 w-4" />Reiniciar
          </Button>
          <Button onClick={onMarkDone} className="rounded-xl gradient-primary text-primary-foreground">
            <CheckCircle2 className="mr-2 h-4 w-4" />Validar
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ completed }: { completed: boolean }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold",
      completed ? "bg-accent/15 text-accent-foreground" : "bg-primary/12 text-primary",
    )}>
      {completed ? <CheckCircle2 className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      {completed ? "Completado" : "En curso"}
    </span>
  );
}

function CueBadge({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-sm font-medium">
      {icon}
      {label}
    </span>
  );
}

function BowlChallenge({ ingredients, selected, onToggle, onAddAll }: {
  ingredients: string[];
  selected: string[];
  onToggle: (item: string) => void;
  onAddAll: () => void;
}) {
  const missing = Math.max(0, ingredients.length - selected.length);
  return (
    <section className="rounded-2xl border border-primary/25 bg-primary/5 p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-semibold">
            <Soup className="h-5 w-5 text-primary" /> Bol del reto
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{missing === 0 ? "Todo dentro" : `Faltan ${missing}`}</p>
        </div>
        <button type="button" onClick={onAddAll} className="rounded-xl bg-background px-3 py-2 text-xs font-semibold text-primary shadow-sm">
          Añadir todo
        </button>
      </div>

      <div className="mb-4 flex justify-center">
        <div className={cn(
          "relative flex h-32 w-32 items-center justify-center rounded-full border-8 bg-background shadow-inner transition-all",
          missing === 0 ? "border-accent/60" : "border-primary/30",
        )}>
          <Soup className="h-12 w-12 text-primary" />
          <span className="absolute bottom-5 rounded-full bg-card px-3 py-1 text-sm font-bold tabular-nums shadow-sm">
            {selected.length}/{ingredients.length || 0}
          </span>
        </div>
      </div>

      {ingredients.length === 0 ? (
        <p className="rounded-xl border border-border bg-background p-3 text-sm text-muted-foreground">Este paso no necesita ingredientes nuevos.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {ingredients.map((ingredient) => {
            const active = selected.includes(ingredient);
            return (
              <button
                key={ingredient}
                type="button"
                onClick={() => onToggle(ingredient)}
                className={cn(
                  "rounded-xl border px-3 py-2 text-sm font-medium transition-all",
                  active ? "border-accent bg-accent text-accent-foreground shadow-sm" : "border-border bg-background hover:border-primary/50",
                )}
              >
                {active ? <CheckCircle2 className="mr-1 inline h-4 w-4" /> : null}
                {ingredient}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function StepChecklist({ items, selected, onToggle }: { items: string[]; selected: string[]; onToggle: (item: string) => void }) {
  return (
    <section className="rounded-2xl border border-border bg-background p-4">
      <div className="mb-4 flex items-center gap-2 font-semibold">
        <ListChecks className="h-5 w-5 text-primary" /> Checklist de control
      </div>
      <div className="space-y-2">
        {items.map((item) => {
          const active = selected.includes(item);
          return (
            <button
              key={item}
              type="button"
              onClick={() => onToggle(item)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-sm font-medium transition-all",
                active ? "border-accent bg-accent/10 text-foreground" : "border-border bg-card hover:border-primary/50",
              )}
            >
              {active ? <CheckCircle2 className="h-5 w-5 text-accent" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
              {item}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function CookingCues({ step }: { step: RecipeStep }) {
  const cues = [
    { icon: <Thermometer className="h-4 w-4" />, label: step.timerSeconds > 0 ? "Mantén el tiempo indicado" : "Control visual" },
    { icon: <Flame className="h-4 w-4" />, label: step.visualCue || "Busca cambio de textura, color u olor" },
  ];
  return (
    <section className="rounded-2xl border border-border bg-background p-4">
      <div className="mb-3 flex items-center gap-2 font-semibold">
        <Target className="h-5 w-5 text-primary" /> Punto esperado
      </div>
      <div className="space-y-2">
        {cues.map((cue) => (
          <div key={cue.label} className="flex items-start gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
            <span className="mt-0.5 text-primary">{cue.icon}</span>
            <span>{cue.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function NextPrep({ items }: { items: string[] }) {
  return (
    <section className="rounded-2xl border border-border bg-background p-4">
      <div className="mb-3 flex items-center gap-2 font-semibold">
        <ChefHat className="h-5 w-5 text-primary" /> Prepara despues
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay preparacion extra antes del siguiente reto.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <span key={item} className="rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium">{item}</span>
          ))}
        </div>
      )}
    </section>
  );
}

function HelpPanel({ recipe, step }: { recipe: Recipe; step: RecipeStep }) {
  const mistakes = recipe.keyPoints.commonMistakes.slice(0, 2);
  const done = recipe.keyPoints.howToKnowItIsDone.slice(0, 2);
  const substitutions = recipe.ingredients.flatMap((ingredient) => ingredient.substitutions.slice(0, 1)).slice(0, 2);

  return (
    <div className="space-y-3 text-sm">
      <HelpBlock title="Ahora busca" items={[step.visualCue || "Una textura y color coherentes con la instruccion."]} />
      {done.length > 0 && <HelpBlock title="Listo cuando" items={done} />}
      {mistakes.length > 0 && <HelpBlock title="Evita" items={mistakes} />}
      {substitutions.length > 0 && <HelpBlock title="Sustituciones" items={substitutions} />}
    </div>
  );
}

function HelpBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="mb-2 font-semibold">{title}</p>
      <ul className="space-y-1 text-muted-foreground">
        {items.map((item) => <li key={item}>- {item}</li>)}
      </ul>
    </div>
  );
}

function getStepIngredients(recipe: Recipe, step: RecipeStep): string[] {
  if (step.stepIngredients.length > 0) return unique(step.stepIngredients.map(cleanLabel).filter(Boolean));
  const text = normalizeText(step.text);
  return recipe.ingredients
    .filter((ingredient) => text.includes(normalizeText(ingredient.name)))
    .map((ingredient) => cleanLabel(`${ingredient.quantity ? `${ingredient.quantity} ${ingredient.unit}`.trim() : ""} ${ingredient.name}`));
}

function getStepTools(recipe: Recipe, step: RecipeStep): string[] {
  const text = normalizeText(step.text);
  const matched = recipe.tools.filter((tool) => text.includes(normalizeText(tool.name))).map((tool) => tool.name);
  if (matched.length > 0) return unique(matched);
  return recipe.tools.slice(0, 2).map((tool) => tool.name);
}

function buildStepTitle(text: string, index: number): string {
  const firstSentence = text.split(/[.!?]/)[0]?.trim() || `Paso ${index + 1}`;
  const words = firstSentence.split(/\s+/).filter(Boolean).slice(0, 7);
  return words.join(" ");
}

function cleanLabel(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeText(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function unique(items: string[]): string[] {
  return Array.from(new Set(items));
}
