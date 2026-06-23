import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  VolumeX,
  X,
  Heart,
  TrendingUp,
  Play,
  Pause,
  Loader2
} from "lucide-react";
import { cookAssistantService } from "@/services/cookAssistantService";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { useRecipeStore } from "../recipe-view/recipeStore";
import { useAuthStore } from "@/features/auth/authStore";
import { EmptyState } from "@/components/EmptyState";
import { useStepTimer } from "./useStepTimer";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import { Seo } from "@/components/Seo";
import {
  DolceGustoWaterGraph,
  ThermomixStepBadge,
  getDolceGustoWaterLevel,
  stepUsesDolceGusto,
  stepUsesThermomix,
} from "@/components/KitchenStepIndicators";
import { MachineInstructionWidget } from "@/components/MachineInstructionWidget";

type CheckMap = Record<number, string[]>;
type NoteMap = Record<number, string>;

export default function CookModePage() {
  const recipe = useRecipeStore((s) => s.current);
  const profile = useAuthStore((s) => s.profile);
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [bowlItems, setBowlItems] = useState<CheckMap>({});
  const [checkItems, setCheckItems] = useState<CheckMap>({});
  const [notes, setNotes] = useState<NoteMap>({});
  const [handsFree, setHandsFree] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const narrator = useRobotNarrator();

  const steps = recipe?.steps ?? [];
  const total = steps.length + 1;
  const isIntro = idx === 0;
  const stepIdx = idx - 1;
  const step = !isIntro ? steps[stepIdx] ?? null : null;
  const stepIngredients = recipe && step ? getStepIngredients(recipe, step) : [];
  const selectedBowlItems = step ? bowlItems[stepIdx] ?? [] : [];
  const checkedItems = step ? checkItems[stepIdx] ?? [] : [];
  const completionPercent = steps.length > 0 ? Math.round((completed.length / steps.length) * 100) : 0;
  const score = completed.length * 100 + Object.values(bowlItems).reduce((sum, items) => sum + items.length * 10, 0);
  const missingCount = Math.max(0, stepIngredients.length - selectedBowlItems.length);
  const professionalMode = profile?.preferences.cookingLevel === "intermedio";
  const hasCompletedAllSteps = steps.length > 0 && completed.length >= steps.length;
  const modeLabel = professionalMode ? "Modo profesional" : "Modo guiado";
  const levelLabel = professionalMode
    ? "Ejecución técnica"
    : profile?.preferences.studentMode
      ? "Perfil estudiante"
      : "Aprendizaje guiado";

  const narrationText = useMemo(() => {
    if (!recipe || !step) return "";
    const visualCue = step.visualCue ? `${professionalMode ? "Punto de control" : "Pista de éxito"}: ${step.visualCue}.` : "";
    const timer = step.timerSeconds > 0 ? `Temporizador recomendado: ${formatStepDuration(step.timerSeconds)}.` : "";
    return `Reto ${stepIdx + 1} de ${recipe.steps.length}. ${buildStepTitle(step.text, stepIdx)}. ${step.text}. ${visualCue} ${timer}`;
  }, [professionalMode, recipe, step, stepIdx]);

  useEffect(() => {
    if (!voiceEnabled || !narrationText) return;
    narrator.speak(narrationText);
  }, [voiceEnabled, narrationText, narrator]);

  useEffect(() => narrator.cancel, [narrator]);

  if (!recipe || !steps.length) {
    return <EmptyState title="Sin pasos" description="Genera una receta primero." />;
  }

  const goNext = () => {
    setNotice("");
    setHelpOpen(false);
    narrator.cancel();
    setIdx((current) => Math.min(total - 1, current + 1));
  };

  const goPrev = () => {
    setNotice("");
    setHelpOpen(false);
    narrator.cancel();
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
    if (!professionalMode && stepIngredients.length > 0 && missingCount > 0) {
      setNotice(`Faltan ${missingCount} ingrediente${missingCount === 1 ? "" : "s"} en el bol.`);
      return;
    }
    setNotice(professionalMode ? "Paso validado. Revisa punto, temperatura y siguiente mise en place." : "Paso completado. Buen ritmo.");
    setCompleted((current) => current.includes(stepIdx) ? current : [...current, stepIdx]);
  };

  const finishCooking = () => {
    setFinishConfirmOpen(false);
    setNotice("");
    setHelpOpen(false);
    narrator.cancel();
    navigate("/recipe");
  };

  const requestFinishCooking = () => {
    if (hasCompletedAllSteps) {
      finishCooking();
      return;
    }
    setFinishConfirmOpen(true);
  };

  const setCurrentNote = (value: string) => {
    setNotes((current) => ({ ...current, [stepIdx]: value }));
  };

  return (
    <div className="min-h-screen bg-[#fdfdfc] pb-12 font-sans text-[#333]">
      <Seo title={`Cocinando: ${recipe.title} - NotCooked`} description="Modo cocinar gamificado con retos, checklists, bol interactivo y temporizadores." path="/cook" noIndex />

      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-6">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 hover:text-gray-800 transition-colors text-sm font-semibold mb-6">
          <ArrowLeft className="w-4 h-4" /> Volver a mis recetas
        </button>

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-heading text-[#333] font-bold flex items-center gap-3">
              {recipe.title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-4">
              <span className="bg-primary text-primary-foreground px-3 py-1.5 rounded-xl text-sm font-bold flex items-center gap-1.5 shadow-sm">
                <ChefHat className="w-4 h-4" /> {modeLabel}
              </span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-gray-500 bg-white px-3 py-1.5 rounded-xl border border-gray-100 shadow-sm">
                <TrendingUp className="w-4 h-4 text-gray-400" /> {levelLabel}
              </span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-gray-500 bg-white px-3 py-1.5 rounded-xl border border-gray-100 shadow-sm">
                <Timer className="w-4 h-4 text-gray-400" /> {recipe.timeMinutes || 45} min
              </span>
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-3 sm:items-end">
            <GameHud score={score} completionPercent={completionPercent} />
            <div className="flex flex-wrap justify-start gap-2 sm:justify-end">
              <ModeToggle
                active={voiceEnabled}
                onClick={() => setVoiceEnabled((value) => !value)}
                disabled={!narrator.supported}
                icon={voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                label={voiceEnabled ? "Voz activa" : "Voz rob?tica"}
              />
              <button
                type="button"
                onClick={() => narrator.speak(narrationText)}
                disabled={!narrator.supported || !narrationText}
                className="motion-chip inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-sm font-bold hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Volume2 className="h-4 w-4" />
                Repetir paso
              </button>
              <ModeToggle
                active={handsFree}
                onClick={() => setHandsFree((value) => !value)}
                icon={<Hand className="h-4 w-4" />}
                label="Texto grande"
              />
              <button
                type="button"
                onClick={requestFinishCooking}
                className="motion-chip inline-flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary px-3 py-2 text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                <BadgeCheck className="h-4 w-4" />
                Terminar de cocinar
              </button>
            </div>
          </div>
        </div>

        <MissionRail recipe={recipe} currentIndex={stepIdx} completed={completed} />

        <div className="mt-6 w-full max-w-6xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={idx}
              initial={{ opacity: 0, transform: "translateY(14px) scale(0.985)", filter: "blur(2px)" }}
              animate={{ opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0px)" }}
              exit={{ opacity: 0, transform: "translateY(-8px) scale(0.99)", filter: "blur(1px)" }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              {isIntro ? (
                <IntroSlide recipe={recipe} professionalMode={professionalMode} onStart={goNext} />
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
                  professionalMode={professionalMode}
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
        </div>

        {/* Footer actions */}
        {!isIntro && (
          <div className="flex items-center justify-between mt-8 max-w-6xl">
            <button 
              onClick={goPrev} 
              disabled={idx === 0}
              className="motion-press flex items-center gap-2 px-6 py-3 rounded-xl border border-gray-200 text-gray-500 font-bold hover:bg-gray-50 disabled:opacity-50 bg-white shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" /> Anterior
            </button>
            <button 
              onClick={markDone}
              className="motion-press flex items-center gap-2 px-8 py-3 rounded-full bg-white text-green-600 border border-green-200 font-bold hover:bg-green-50 shadow-sm"
            >
              <CheckCircle2 className="w-5 h-5" /> Marcar como completado
            </button>
            <button 
              onClick={goNext}
              disabled={idx >= total - 1}
              className="motion-press flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 shadow-sm disabled:opacity-50"
            >
              Siguiente <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <AlertDialog open={finishConfirmOpen} onOpenChange={setFinishConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>seguro que quieres terminar</AlertDialogTitle>
            <AlertDialogDescription>
              Aún quedan pasos sin marcar como completados. Puedes seguir cocinando o terminar ahora y volver a la receta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Seguir cocinando</AlertDialogCancel>
            <AlertDialogAction onClick={finishCooking}>Terminar de cocinar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function useRobotNarrator() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
  }, [supported]);

  const speak = useCallback((text: string) => {
    if (!supported || !text.trim()) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const spanishVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith("es"));

    utterance.lang = spanishVoice?.lang ?? "es-ES";
    utterance.voice = spanishVoice ?? null;
    utterance.rate = 0.88;
    utterance.pitch = 0.55;
    utterance.volume = 1;

    window.speechSynthesis.speak(utterance);
  }, [supported]);

  return useMemo(() => ({ supported, speak, cancel }), [cancel, speak, supported]);
}

function GameHud({ score, completionPercent }: { score: number; completionPercent: number }) {
  return (
    <div className="flex items-center gap-4 bg-white rounded-2xl p-2 pr-4 border border-gray-100 shadow-sm">
      <div className="bg-secondary text-primary px-4 py-2 rounded-xl flex flex-col items-center justify-center">
        <div className="flex items-center gap-1.5 font-bold text-lg">
          <Trophy className="h-4 w-4" />
          <span>{score} pts</span>
        </div>
        <div className="text-xs font-semibold text-gray-500 flex items-center gap-1">
          Racha <Flame className="h-3 w-3 text-primary" /> 3
        </div>
      </div>
      <div className="flex items-center gap-3 border-l border-gray-100 pl-4">
        <div className="w-12 h-12 bg-gray-100 rounded-full border-2 border-white shadow-sm flex items-center justify-center text-xl overflow-hidden relative">
          <div className="absolute inset-0 bg-orange-100 flex items-end justify-center pb-1"><ChefHat className="w-8 h-8 text-orange-400"/></div>
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold text-gray-700">Nivel 2</span>
          <div className="w-12 h-1.5 bg-gray-200 rounded-full mt-1 overflow-hidden">
            <div className="h-full bg-primary w-1/3 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ModeToggle({ active, onClick, icon, label, disabled = false }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "motion-chip inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50",
        active ? "border-primary bg-primary text-primary-foreground shadow-elegant" : "border-border bg-card hover:border-primary/40",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function IntroSlide({ recipe, professionalMode, onStart }: { recipe: Recipe; professionalMode: boolean; onStart: () => void }) {
  return (
    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-gray-100">
      <div className="text-center max-w-2xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 bg-secondary text-primary px-4 py-2 rounded-full font-bold">
          <Gamepad2 className="h-5 w-5" /> {professionalMode ? "Servicio preparado" : "Misión de cocina lista"}
        </div>
        <h2 className="text-4xl font-heading font-bold text-[#333]">{professionalMode ? "Ejecuta la receta por pases" : "¿Todo preparado para empezar?"}</h2>
        <p className="text-gray-500 text-lg">
          {professionalMode
            ? `Tienes ${recipe.steps.length} pases. Controla mise en place, punto, temperatura y tiempos sin bloqueos didácticos.`
            : `Tienes ${recipe.steps.length} retos por delante. Recuerda seguir los pasos, llenar el bol y usar el temporizador.`}
        </p>
        <Button onClick={onStart} className="motion-press mt-8 px-8 py-6 text-lg rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm font-bold">
          <ChefHat className="mr-2 h-6 w-6" /> {professionalMode ? "Empezar servicio" : "Empezar a cocinar"}
        </Button>
      </div>
    </div>
  );
}

function MissionRail({ recipe, currentIndex, completed }: { recipe: Recipe; currentIndex: number; completed: number[] }) {
  return (
    <div className="flex items-center gap-0 w-full overflow-x-auto pb-4 pt-2 scrollbar-none max-w-6xl mx-auto">
      {recipe.steps.map((step, index) => {
        const done = completed.includes(index);
        const active = index === currentIndex;
        return (
          <React.Fragment key={`${index}-${step.text}`}>
            <div className={cn("flex items-center gap-2 shrink-0 transition-[color,transform] duration-150 ease-out", active ? "text-primary" : done ? "text-green-600" : "text-gray-400")}>
              {active ? (
                <div className="motion-enter-soft flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-gray-100 shadow-sm">
                  <div className="w-8 h-8 rounded-full border-[3px] border-primary flex items-center justify-center font-bold text-primary bg-white">
                    {index + 1}
                  </div>
                  <div className="flex flex-col pr-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-primary leading-none">Reto {index + 1}</span>
                    <span className="text-sm font-bold text-gray-800 truncate max-w-[120px]">{buildStepTitle(step.text, index)}</span>
                  </div>
                </div>
              ) : done ? (
                 <div className="flex items-center gap-2">
                   <div className="motion-enter-soft w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white shadow-sm">
                     <CheckCircle2 className="w-5 h-5" />
                   </div>
                   <div className="flex flex-col">
                     <span className="text-sm font-bold text-gray-800">{index + 1}</span>
                     <span className="text-xs text-gray-500 truncate max-w-[100px] font-medium">{buildStepTitle(step.text, index)}</span>
                   </div>
                 </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-400 border border-gray-200">
                    {index + 1}
                  </div>
                </div>
              )}
            </div>
            {index < recipe.steps.length - 1 && (
              <div className="flex-1 min-w-[20px] max-w-[40px] px-2 flex items-center">
                <div className={cn("w-full h-[2px] rounded-full", done ? "bg-green-500" : "bg-gray-200")} />
              </div>
            )}
          </React.Fragment>
        );
      })}
      <div className="flex-1 min-w-[20px] max-w-[40px] px-2 flex items-center">
        <div className="w-full h-[2px] rounded-full bg-gray-200" />
      </div>
      <div className="shrink-0 text-xl filter grayscale opacity-60" />
    </div>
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
  professionalMode: boolean;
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
    professionalMode,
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
  const timer = useStepTimer(step.timerSeconds);
  const machineInstructions = recipe.machineInstructions ?? [];
  const stepInstructions = machineInstructions.filter((instruction) => instruction.appliesToStep === stepIndex + 1 || instruction.appliesToStep === stepIndex);
  const usesThermomix = stepInstructions.some((instruction) => instruction.type === "thermomix")
    || (machineInstructions.length === 0 && stepUsesThermomix(recipe, step));
  const usesDolceGusto = stepInstructions.some((instruction) => instruction.type === "cafetera_universal")
    || (machineInstructions.length === 0 && stepUsesDolceGusto(recipe, step));

  const checklist = useMemo(() => {
    const items = professionalMode ? ["Mise en place revisada"] : ["Leí la instrucción"];
    if (step.visualCue) items.push(professionalMode ? "Punto de control revisado" : "Punto visual revisado");
    if (step.timerSeconds > 0) items.push(professionalMode ? "Tiempo bajo control" : "Temporizador preparado");
    return items;
  }, [professionalMode, step.timerSeconds, step.visualCue]);

  return (
    <div className="bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-gray-100 relative">
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1fr] gap-8">
        <div className="space-y-6 flex flex-col justify-center">
          <div>
            <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wider uppercase mb-3">
              <Target className="w-4 h-4" /> {professionalMode ? "Pase" : "Reto"} {stepIndex + 1} de {recipe.steps.length}
            </div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="text-4xl font-heading text-[#333] font-bold leading-tight">{buildStepTitle(step.text, stepIndex)}</h2>
              {usesThermomix ? <ThermomixStepBadge compact /> : null}
              {usesDolceGusto ? <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800">Cafetera universal</span> : null}
            </div>
            <p className={cn("text-gray-600 leading-relaxed", handsFree ? "text-xl" : "text-base")}>{step.text}</p>
            {stepInstructions.length > 0 ? <MachineInstructionWidget instructions={stepInstructions} compact /> : null}
            {stepInstructions.length === 0 && usesDolceGusto ? (
              <DolceGustoWaterGraph level={getDolceGustoWaterLevel(step)} step={step} compact />
            ) : null}
          </div>

          <div className="flex gap-4">
            <div className="bg-[#fcfcfb] rounded-2xl p-4 flex-1 border border-gray-100">
              <div className="flex items-center gap-2 text-primary mb-1">
                <Flame className="w-4 h-4" />
                <span className="font-bold text-sm text-gray-700">{professionalMode ? "Control de calor" : "Calor"}</span>
              </div>
              <span className="font-bold text-[#333]">Medio</span>
              <div className="flex gap-1 mt-2">
                <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                <div className="w-2.5 h-2.5 rounded-full bg-gray-200" />
              </div>
            </div>
            <div className="bg-[#fcfcfb] rounded-2xl p-4 flex-1 border border-gray-100">
              <div className="flex items-center gap-2 text-gray-500 mb-1">
                <Timer className="w-4 h-4" />
                <span className="font-bold text-sm text-gray-600 leading-tight">{professionalMode ? "Tiempo de pase" : "Tiempo estimado"}</span>
              </div>
              <span className="font-bold text-[#333]">{step.timerSeconds > 0 ? `${formatClock(step.timerSeconds)} min` : "Acción rápida"}</span>
            </div>
          </div>

          <div className="bg-[#fffcf5] rounded-2xl p-5 border border-orange-100">
            <div className="flex items-center gap-2 text-[#e69b00] font-bold text-sm mb-2">
              <Sparkles className="w-4 h-4" /> {professionalMode ? "Punto de control" : "Pista de éxito"}
            </div>
            <p className="text-sm text-gray-700">{step.visualCue || "Remueve de vez en cuando para que se cocine parejo y no se pegue."}</p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center py-4 lg:py-0 border-y lg:border-y-0 lg:border-x border-gray-100 relative">
          <div className="relative w-[280px] h-[280px] flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full transform -rotate-90 text-primary">
              <circle
                cx="140"
                cy="140"
                r="130"
                stroke="currentColor"
                strokeWidth="12"
                fill="none"
                strokeDasharray="816"
                strokeDashoffset={step.timerSeconds > 0 ? (816 - (timer.seconds / step.timerSeconds) * 816) : 816}
                strokeLinecap="round"
                className="transition-[stroke-dashoffset] duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)]"
              />
            </svg>
            <div className="absolute inset-0 rounded-full border-[12px] border-secondary -z-10" />
            <div className="absolute inset-[16px] rounded-full bg-white shadow-inner flex items-center justify-center overflow-hidden border border-gray-50">
              <Soup className="w-32 h-32 text-primary/80 drop-shadow-sm" />
            </div>
            <Sparkles className="kitchen-loader-steam absolute top-12 left-10 text-[#e69b00] w-6 h-6" />
            <Sparkles className="absolute bottom-16 right-10 text-primary w-4 h-4 opacity-50" />
          </div>

          <div className="mt-8 text-center bg-white rounded-full px-8 py-2.5 shadow-sm border border-gray-100 min-w-[200px] flex flex-col items-center">
            <div className="text-[40px] font-bold text-primary leading-none tracking-tight">
              {step.timerSeconds > 0 ? formatClock(timer.seconds) : "00:00"}
            </div>
            <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">Tiempo restante</div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => timer.running ? timer.pause() : timer.start()}
              disabled={step.timerSeconds === 0 || timer.seconds === 0}
              className="motion-press flex items-center gap-2 px-6 py-2 rounded-full border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              {timer.running ? <><Pause className="w-4 h-4" /> Pausar</> : <><Play className="w-4 h-4" /> Iniciar</>}
            </button>
            {timer.seconds < step.timerSeconds && !timer.running && (
              <button
                onClick={timer.reset}
                className="motion-press flex items-center gap-2 px-4 py-2 rounded-full border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50"
                title="Reiniciar temporizador"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <BowlChallenge ingredients={stepIngredients} selected={selectedBowlItems} professionalMode={professionalMode} onToggle={onToggleBowlItem} onAddAll={onAddAllToBowl} />
          <StepChecklist items={checklist} selected={checkedItems} tools={tools} professionalMode={professionalMode} onToggle={onToggleCheck} />
        </div>
      </div>

      {notice && (
        <div className={cn("mt-6 rounded-xl border px-4 py-3 text-sm font-medium text-center", !professionalMode && missingCount > 0 ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-green-200 bg-green-50 text-green-700")}>
          {notice}
        </div>
      )}

      <div className="mt-8 pt-6 border-t border-gray-100 grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6">
        <div className="bg-[#fcfcfb] rounded-2xl p-4 border border-gray-100 md:min-w-[250px]">
          <div className="flex justify-between items-center cursor-pointer" onClick={onToggleHelp}>
            <div className="flex items-center gap-2 text-primary font-bold text-sm">
              <HelpCircle className="w-5 h-5" /> {professionalMode ? "Consulta técnica" : "¿Necesitas ayuda?"}
            </div>
            <div className="motion-press text-gray-400 font-bold text-xs bg-white px-2 py-1 rounded-md border border-gray-200 hover:bg-gray-50">{helpOpen ? "Ocultar" : "Ver"}</div>
          </div>
          {helpOpen && <div className="mt-4"><HelpPanel recipe={recipe} step={step} /></div>}
        </div>

        <div className="bg-[#fcfcfb] rounded-2xl p-4 border border-gray-100 flex items-start gap-3 relative">
          <StickyNote className="w-5 h-5 text-gray-400 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold text-sm text-gray-700 mb-1">{professionalMode ? "Notas de ejecución" : "Notas para este paso"}</div>
            <textarea
              value={note}
              onChange={(event) => onNoteChange(event.target.value)}
              className="w-full bg-transparent text-sm text-gray-500 resize-none outline-none border-none placeholder:text-gray-400 min-h-[40px]"
              placeholder={professionalMode ? "Punto, ajuste de sal, temperatura o cambio de técnica..." : "Escribe aquí tus notas o recordatorios..."}
            />
          </div>
          <button className="absolute bottom-4 right-4 text-xs font-bold text-gray-400 hover:text-gray-600">Guardar</button>
        </div>
      </div>
    </div>
  );
}

function BowlChallenge({ ingredients, selected, professionalMode, onToggle, onAddAll }: {
  ingredients: string[];
  selected: string[];
  professionalMode: boolean;
  onToggle: (item: string) => void;
  onAddAll: () => void;
}) {
  return (
    <div className="bg-[#fcfcfb] rounded-2xl p-5 border border-gray-100">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 font-bold text-gray-800">
          <Soup className="w-5 h-5 text-[#e69b00]" /> {professionalMode ? "Mise en place" : "Ingredientes en juego"}
        </div>
        <button type="button" onClick={onAddAll} className="text-xs font-bold text-primary hover:underline">
          {professionalMode ? "Marcar listo" : "Añadir todo"}
        </button>
      </div>
      <div className="flex justify-center mb-5">
        <div className="relative w-32 h-16 bg-white rounded-b-full shadow-sm border border-gray-100 flex items-center justify-center overflow-hidden border-t-0">
          <Heart className="absolute bottom-2 text-primary w-5 h-5 fill-current" />
        </div>
      </div>
      {ingredients.length === 0 ? (
        <p className="text-sm text-gray-400 text-center">{professionalMode ? "Sin mise en place adicional." : "No necesitas ingredientes extra aquí."}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {ingredients.map((ing) => {
            const active = selected.includes(ing);
            return (
              <button key={ing} onClick={() => onToggle(ing)} className={cn("motion-chip px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border", active ? "bg-green-50 text-green-700 border-green-200" : "bg-white text-gray-500 border-gray-200 hover:border-gray-300")}>
                {active ? <CheckCircle2 className="w-3.5 h-3.5 text-green-500" /> : <div className="w-3 h-3 rounded-full border-[1.5px] border-red-300" />} {ing}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StepChecklist({ items, selected, tools, professionalMode, onToggle }: { items: string[]; selected: string[]; tools: string[]; professionalMode: boolean; onToggle: (item: string) => void }) {
  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="font-bold text-gray-800 flex items-center gap-2">
          {professionalMode ? "Control de ejecución" : "Tu progreso"}
        </div>
        <ArrowRight className="w-4 h-4 text-gray-400" />
      </div>
      <div className="flex items-center gap-2 text-sm text-gray-600 mb-5 font-medium">
        <CheckCircle2 className="w-4 h-4 text-green-500" /> {selected.length} {professionalMode ? "controles listos" : "requisitos listos"}
      </div>

      <div className="space-y-2 mb-5">
        {items.map((item) => {
          const active = selected.includes(item);
          return (
            <button key={item} type="button" onClick={() => onToggle(item)} className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium", active ? "border-green-200 bg-green-50 text-green-700" : "border-gray-100 bg-[#fcfcfb] text-gray-600")}>
              <CheckCircle2 className={cn("h-4 w-4", active ? "text-green-500" : "text-gray-300")} />
              {item}
            </button>
          );
        })}
      </div>

      {tools.length > 0 && (
        <>
          <div className="font-bold text-sm text-gray-800 mb-3 flex items-center gap-2">
            <Utensils className="w-4 h-4 text-gray-400" /> {professionalMode ? "Equipo" : "Útiles a la vista"}
          </div>
          <div className="space-y-2">
            {tools.map((tool) => (
              <div key={tool} className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                <CheckCircle2 className="w-4 h-4 text-green-500" /> {tool}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainingSeconds = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}
function HelpPanel({ recipe, step }: { recipe: Recipe; step: RecipeStep }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const mistakes = recipe.keyPoints.commonMistakes.slice(0, 2);
  const done = recipe.keyPoints.howToKnowItIsDone.slice(0, 2);
  const substitutions = recipe.ingredients.flatMap((ingredient) => ingredient.substitutions.slice(0, 1)).slice(0, 2);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!question.trim() || isLoading) return;
    
    setIsLoading(true);
    setAnswer("");
    try {
      const response = await cookAssistantService.askQuestion({
        recipeTitle: recipe.title,
        stepText: step.text,
        question: question.trim(),
        contextTools: getStepTools(recipe, step),
        contextIngredients: getStepIngredients(recipe, step)
      });
      setAnswer(response);
      setQuestion("");
    } catch (error) {
      setAnswer("Ups, hubo un problema conectando con el asistente. Inténtalo de nuevo más tarde.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-3 text-sm">
      <form onSubmit={handleSubmit} className="rounded-xl border border-primary/20 bg-secondary/60 p-3">
        <label htmlFor="cook-step-question" className="mb-2 block font-semibold text-foreground flex items-center gap-2">
          Pregunta sobre este paso al Asistente IA <Sparkles className="w-4 h-4 text-primary" />
        </label>
        <div className="flex gap-2">
          <input
            id="cook-step-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            disabled={isLoading}
            className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            placeholder="Ej: ¿cómo sé si está dorado?"
          />
          <button
            type="submit"
            disabled={isLoading || !question.trim()}
            className="motion-press flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 min-w-[110px]"
          >
            {isLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Pensando</> : "Preguntar"}
          </button>
        </div>
        {answer && (
          <div className="mt-3 rounded-xl bg-white p-3 leading-6 text-gray-700 whitespace-pre-wrap border border-gray-100 shadow-sm flex items-start gap-3">
            <ChefHat className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <p>{answer}</p>
          </div>
        )}
      </form>

      <HelpBlock title="Ahora busca" items={[step.visualCue || "Una textura y color coherentes con la instrucción."]} />
      {done.length > 0 && <HelpBlock title="Listo cuando" items={done} />}
      {mistakes.length > 0 && <HelpBlock title="Evita" items={mistakes} />}
      {substitutions.length > 0 && <HelpBlock title="Sustituciones" items={substitutions} />}
    </div>
  );
}

function buildStepAssistantAnswer(recipe: Recipe, step: RecipeStep, question: string): string {
  const normalizedQuestion = normalizeText(question);
  const time = step.timerSeconds > 0
    ? `Este paso tiene un tiempo claro: ${formatStepDuration(step.timerSeconds)}.`
    : "Este paso no necesita temporizador; hazlo con calma y avanza cuando la señal visual coincida.";
  const visualCue = step.visualCue
    ? `La señal más importante es: ${step.visualCue}.`
    : "Mira que el aspecto sea uniforme y coherente con la instrucción antes de seguir.";
  const ingredients = step.stepIngredients.length > 0
    ? `Ingredientes de este paso: ${step.stepIngredients.join(", ")}.`
    : "No parece que tengas que añadir ingredientes nuevos en este paso.";
  const tools = getStepTools(recipe, step);
  const toolsLine = tools.length > 0
    ? `Ten a mano: ${tools.join(", ")}.`
    : "Usa el utensilio más cómodo que tengas para controlar bien el paso.";
  const commonMistake = recipe.keyPoints.commonMistakes[0]
    ? `Evita esto: ${recipe.keyPoints.commonMistakes[0]}`
    : "Si dudas, baja un poco el fuego y revisa más a menudo; es más fácil corregir que arreglar algo quemado.";

  if (!normalizedQuestion) {
    return `${time} ${visualCue} ${ingredients}`;
  }

  if (includesAny(normalizedQuestion, ["tiempo", "cuanto", "cuánto", "minuto", "temporizador", "esperar"])) {
    return `${time} Si el color, olor o textura llega antes, baja el fuego o retira del calor; no esperes a que se queme. ${visualCue}`;
  }

  if (includesAny(normalizedQuestion, ["listo", "punto", "dorado", "hecho", "textura", "color", "olor"])) {
    return `${visualCue} Si todavía está pálido, duro, líquido o crudo, dale un poco más de tiempo y revisa cada minuto.`;
  }

  if (includesAny(normalizedQuestion, ["ingrediente", "añado", "anado", "poner", "cantidad", "sustituir", "cambiar"])) {
    return `${ingredients} Añádelos poco a poco si el paso implica mezcla, y remueve para repartirlos antes de continuar.`;
  }

  if (includesAny(normalizedQuestion, ["utensilio", "sarten", "sartén", "olla", "cuchillo", "batidor", "bandeja"])) {
    return `${toolsLine} Si el recipiente se llena demasiado, usa uno más grande para que el calor llegue de forma uniforme.`;
  }

  if (includesAny(normalizedQuestion, ["error", "quem", "pega", "salado", "crudo", "seco", "espeso", "liquido", "líquido"])) {
    return `${commonMistake} Para corregir, baja el fuego, remueve y avanza por señales visuales, no solo por intuición.`;
  }

  return `${time} ${visualCue} ${ingredients} ${toolsLine}`;
}

function includesAny(value: string, terms: string[]): boolean {
  return terms.some((term) => value.includes(normalizeText(term)));
}

function formatStepDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes <= 0) return `${remainingSeconds} segundos`;
  if (remainingSeconds === 0) return `${minutes} minuto${minutes === 1 ? "" : "s"}`;
  return `${minutes} minuto${minutes === 1 ? "" : "s"} y ${remainingSeconds} segundos`;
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
  const text = normalizeText(step.text);
  const stepIngsNormalized = step.stepIngredients.map(normalizeText);
  
  const matchedFromRecipe = recipe.ingredients
    .filter((ingredient) => {
       const ingName = normalizeText(ingredient.name);
       return text.includes(ingName) || stepIngsNormalized.some(s => s.includes(ingName) || ingName.includes(s));
    })
    .map((ingredient) => cleanLabel(`${ingredient.quantity ? `${ingredient.quantity} ${ingredient.unit}`.trim() : ""} ${ingredient.name}`));
    
  const allMatched = [...matchedFromRecipe];
  
  step.stepIngredients.forEach(si => {
     const cleanSi = cleanLabel(si);
     const normalizedSi = normalizeText(cleanSi);
     const alreadyIncluded = matchedFromRecipe.some(m => normalizeText(m).includes(normalizedSi));
     if (!alreadyIncluded && cleanSi) {
         allMatched.push(cleanSi);
     }
  });

  return unique(allMatched);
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
