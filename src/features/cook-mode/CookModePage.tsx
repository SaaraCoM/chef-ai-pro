import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  ImageIcon,
  Play,
  Pause,
  Loader2
} from "lucide-react";
import { toast } from "sonner";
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
import { recipeRepository } from "@/repositories/recipeRepository";
import { recipeImageService } from "@/services/recipeImageService";
import { EmptyState } from "@/components/EmptyState";
import { useStepTimer } from "./useStepTimer";
import type { Recipe } from "@/models/recipe";
import type { RecipeStep } from "@/models/recipeStep";
import type { VisualElement } from "@/models/visualElement";
import { Seo } from "@/components/Seo";
import {
  DolceGustoWaterGraph,
  ThermomixStepPanel,
  getDolceGustoWaterLevel,
  stepUsesDolceGusto,
  stepUsesThermomix,
} from "@/components/KitchenStepIndicators";
import { MachineInstructionWidget } from "@/components/MachineInstructionWidget";
import { useTranslation } from "@/i18n/LanguageProvider";
import { fridgeInventoryService } from "@/services/fridgeInventoryService";
import { buildFridgeAvailability } from "@/models/fridgeInventory";
import { getMeasurementUnitLabel } from "@/models/measurementUnit";
import { formatIngredientMeasurement, formatMeasurementText, inferMeasurementUnit } from "@/services/recipeMeasurementService";
import { StepVisualDisplay } from "./StepVisualDisplay";
import { AssistantAnswer } from "./AssistantAnswer";
import { resolveVisualMode, type VisualMode } from "@/models/visualSupport";

type CheckMap = Record<number, string[]>;
type NoteMap = Record<number, string>;
type StepImageStatusMap = Record<number, boolean>;

function cookingSessionStorageKey(recipe: Recipe): string {
  return `notcooked:cooking-session:${recipe.id ?? normalizeText(recipe.title).slice(0, 60)}`;
}

function getOrCreateCookingSessionId(recipe: Recipe): string {
  const storageKey = cookingSessionStorageKey(recipe);
  const existing = sessionStorage.getItem(storageKey);
  if (existing) return existing;
  const next = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  sessionStorage.setItem(storageKey, next);
  return next;
}

export default function CookModePage() {
  const recipe = useRecipeStore((s) => s.current);
  const patchRecipe = useRecipeStore((s) => s.patch);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const [visualOverride, setVisualOverride] = useState<VisualMode | null>(null);
  const visualMode = visualOverride ?? resolveVisualMode(profile?.preferences);
  const canGenerateImages = !!useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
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
  const [finishing, setFinishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [generatingStepImages, setGeneratingStepImages] = useState<StepImageStatusMap>({});
  const narrator = useRobotNarrator();
  const { text, language } = useTranslation();

  const displayMeasurementUnit = recipe?.displayMeasurementUnit ?? inferMeasurementUnit(recipe?.ingredients ?? []);
  const servingScale = recipe ? recipe.servings / (recipe.baseServings ?? recipe.servings) : 1;
  const presentedRecipe = useMemo(() => recipe ? {
    ...recipe,
    displayMeasurementUnit,
    steps: recipe.steps.map((candidate) => ({
      ...candidate,
      text: formatMeasurementText(candidate.text, displayMeasurementUnit, language, servingScale),
      instruction: formatMeasurementText(candidate.instruction, displayMeasurementUnit, language, servingScale),
      stepIngredients: candidate.stepIngredients.map((item) => formatMeasurementText(item, displayMeasurementUnit, language, servingScale)),
    })),
  } : null, [displayMeasurementUnit, language, recipe, servingScale]);

  const steps = presentedRecipe?.steps ?? [];
  const total = steps.length + 1;
  const isIntro = idx === 0;
  const stepIdx = idx - 1;
  const step = !isIntro ? steps[stepIdx] ?? null : null;
  const stepIngredients = presentedRecipe && step ? getStepIngredients(presentedRecipe, step, language) : [];
  const selectedBowlItems = step ? bowlItems[stepIdx] ?? [] : [];
  const checkedItems = step ? checkItems[stepIdx] ?? [] : [];
  const missingCount = Math.max(0, stepIngredients.length - selectedBowlItems.length);
  const professionalMode = profile?.preferences.cookingLevel === "intermedio";
  const hasCompletedAllSteps = steps.length > 0 && completed.length >= steps.length;
  const modeLabel = professionalMode ? text("Professional mode", "Modo profesional") : text("Guided mode", "Modo guiado");
  const levelLabel = professionalMode
    ? text("Technical execution", "Ejecución técnica")
    : profile?.preferences.studentMode
      ? text("Student profile", "Perfil estudiante")
      : text("Guided learning", "Aprendizaje guiado");

  const narrationText = useMemo(() => {
    if (!presentedRecipe || !step) return "";
    const visualCue = step.visualCue ? `${professionalMode ? "Punto de control" : "Pista de éxito"}: ${step.visualCue}.` : "";
    const timer = step.timerSeconds > 0 ? `Temporizador recomendado: ${formatStepDuration(step.timerSeconds)}.` : "";
    return `Reto ${stepIdx + 1} de ${presentedRecipe.steps.length}. ${buildStepTitle(step.text, stepIdx)}. ${step.text}. ${visualCue} ${timer}`;
  }, [professionalMode, presentedRecipe, step, stepIdx]);

  useEffect(() => {
    if (!voiceEnabled || !narrationText) return;
    narrator.speak(narrationText);
  }, [voiceEnabled, narrationText, narrator]);

  useEffect(() => narrator.cancel, [narrator]);

  if (!recipe || !steps.length) {
    return <EmptyState title={text("No steps", "Sin pasos")} description={text("Generate a recipe first.", "Genera una receta primero.")} />;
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
      setNotice(text(`${missingCount} ingredient${missingCount === 1 ? " is" : "s are"} missing from the bowl.`, `Faltan ${missingCount} ingrediente${missingCount === 1 ? "" : "s"} en el bol.`));
      return;
    }
    setNotice(professionalMode ? text("Step validated. Check doneness, temperature, and the next mise en place.", "Paso validado. Revisa punto, temperatura y siguiente mise en place.") : text("Step completed. Good pace.", "Paso completado. Buen ritmo."));
    setCompleted((current) => current.includes(stepIdx) ? current : [...current, stepIdx]);
  };

  const finishCooking = async () => {
    if (finishing || !recipe) return;
    setFinishing(true);
    setFinishConfirmOpen(false);
    setNotice("");
    setHelpOpen(false);
    narrator.cancel();
    try {
      if (user) {
        const inventory = await fridgeInventoryService.list(user.uid);
        const availability = buildFridgeAvailability(recipe.ingredients, inventory);
        if (availability.adjustments.length > 0) {
          const consumed = await fridgeInventoryService.consume(
            getOrCreateCookingSessionId(recipe),
            recipe.title,
            availability.adjustments,
          );
          if (consumed) {
            await queryClient.invalidateQueries({ queryKey: ["fridge-inventory", user.uid] });
            toast.success(text("Your fridge was updated with the ingredients used.", "Tu nevera se actualizó con los ingredientes utilizados."));
          }
        }
      }
      sessionStorage.removeItem(cookingSessionStorageKey(recipe));
      navigate("/recipe");
    } catch (error) {
      toast.error(error instanceof Error
        ? error.message
        : text("The fridge could not be updated. Try finishing again.", "No se pudo actualizar la nevera. Intenta terminar de nuevo."));
    } finally {
      setFinishing(false);
    }
  };

  const requestFinishCooking = () => {
    if (hasCompletedAllSteps) {
      void finishCooking();
      return;
    }
    setFinishConfirmOpen(true);
  };

  const setCurrentNote = (value: string) => {
    setNotes((current) => ({ ...current, [stepIdx]: value }));
  };

  const generateStepReferenceImage = async (targetIndex: number) => {
    if (!recipe || !canGenerateImages) return;
    const targetStep = recipe.steps[targetIndex];
    if (!targetStep || generatingStepImages[targetIndex]) return;
    if (!user) {
      toast.error(text("Sign in to generate reference images.", "Inicia sesión para generar imágenes de referencia."));
      return;
    }

    setGeneratingStepImages((current) => ({ ...current, [targetIndex]: true }));
    try {
      const imageUrl = await recipeImageService.forStep(recipe, targetStep, targetIndex);
      if (!imageUrl) {
        toast.error(text("The reference image could not be generated.", "No se pudo generar la imagen de referencia."));
        return;
      }

      const updatedSteps = recipe.steps.map((candidate, index) =>
        index === targetIndex ? { ...candidate, imageUrl } : candidate,
      );
      const updatedRecipe = { ...recipe, steps: updatedSteps };
      patchRecipe({ steps: updatedSteps });

      if (recipe.id) {
        try {
          await recipeRepository.save(user.uid, updatedRecipe);
          queryClient.invalidateQueries({ queryKey: ["recipes", user.uid] });
        } catch {
          toast.warning(text("Image generated, but it could not be saved to the recipe.", "Imagen generada, pero no se pudo guardar en la receta."));
          return;
        }
      }

      toast.success(text("Reference image generated.", "Imagen de referencia generada."));
    } catch {
      toast.error(text("The reference image could not be generated.", "No se pudo generar la imagen de referencia. Reinténtalo."));
    } finally {
      setGeneratingStepImages((current) => ({ ...current, [targetIndex]: false }));
    }
  };

  const persistStepVisuals = async (targetIndex: number, visuals: VisualElement[]) => {
    if (!recipe || !user || visualMode !== "pictograms" || !visuals.length) return;
    const currentStep = recipe.steps[targetIndex];
    if (currentStep.visuals?.length && currentStep.visuals.every((item) => item.url)) return;
    const updatedSteps = recipe.steps.map((candidate, index) =>
      index === targetIndex ? { ...candidate, visuals } : candidate,
    );
    patchRecipe({ steps: updatedSteps });
    if (recipe.id) {
      try {
        await recipeRepository.save(user.uid, { ...recipe, steps: updatedSteps });
        queryClient.invalidateQueries({ queryKey: ["recipes", user.uid] });
      } catch {
        toast.warning(text("Pictograms loaded but could not be saved.", "Los pictogramas se cargaron, pero no se pudieron guardar."));
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#fbf8f3] pb-10 font-sans text-[#2f2924]">
      <Seo title={`${text("Cooking", "Cocinando")}: ${recipe.title} - NotCooked`} description={text("Gamified cooking mode with challenges, checklists, an interactive bowl, and timers.", "Modo cocinar gamificado con retos, checklists, bol interactivo y temporizadores.")} path="/cook" noIndex />

      <div className="mx-auto max-w-[1180px] px-3 pt-3 sm:px-5 lg:px-0 lg:pt-2">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="text-lg font-semibold text-[#6d6258]">{text("Cooking", "Cocinando")}</div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="max-w-full truncate text-[32px] font-bold leading-tight text-[#2f2924]">
                {recipe.title}
              </h1>
              <span className="inline-flex h-9 items-center rounded-full border border-[#ffd6c4] bg-[#fff1e9] px-4 text-sm font-bold text-[#d94a1f]">
                {modeLabel}
              </span>
              <span className="inline-flex h-9 items-center rounded-full border border-[#ffd6c4] bg-white px-4 text-sm font-bold text-[#d94a1f]">
                {text(`${recipe.servings} servings`, `${recipe.servings} raciones`)} · {getMeasurementUnitLabel(displayMeasurementUnit, language)}
              </span>
              <span className="inline-flex h-9 items-center rounded-full border border-[#d9e8de] bg-[#eef5f0] px-4 text-sm font-bold text-[#0f4b3a]">
                {levelLabel}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="motion-press inline-flex min-h-12 items-center gap-2 rounded-full border border-[#e6ddd3] bg-white px-4 text-sm font-bold text-[#6e6760] hover:bg-[#fff8f0]"
            >
              <ArrowLeft className="h-4 w-4" />
              {text("Back", "Volver")}
            </button>
            <ModeToggle
              active={voiceEnabled}
              onClick={() => setVoiceEnabled((value) => !value)}
              disabled={!narrator.supported}
              icon={voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              label={voiceEnabled ? text("Voice on", "Voz activa") : text("Robot voice", "Voz robótica")}
            />
            <button
              type="button"
              onClick={() => narrator.speak(narrationText)}
              disabled={!narrator.supported || !narrationText}
              className="motion-chip inline-flex h-10 items-center gap-2 rounded-full border border-[#e6ddd3] bg-white px-4 text-sm font-bold text-[#4d453f] hover:bg-[#fff8f0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Volume2 className="h-4 w-4" />
              {text("Repeat", "Repetir")}
            </button>
            <ModeToggle
              active={handsFree}
              onClick={() => setHandsFree((value) => !value)}
              icon={<Hand className="h-4 w-4" />}
              label={text("Large text", "Texto grande")}
            />
            <button
              type="button"
              onClick={requestFinishCooking}
              disabled={finishing}
              className="motion-chip inline-flex h-10 items-center gap-2 rounded-full bg-[#ff642d] px-4 text-sm font-bold text-white shadow-[0_12px_24px_rgba(36,28,22,0.12)] hover:bg-[#f05a19]"
            >
              {finishing ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <BadgeCheck className="h-4 w-4" />}
              {finishing ? text("Updating fridge", "Actualizando nevera") : text("Finish", "Terminar")}
            </button>
          </div>
        </div>

        <MissionRail recipe={presentedRecipe} currentIndex={stepIdx} completed={completed} />

        <div className="mt-7 w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={idx}
              initial={{ opacity: 0, transform: "translateY(14px) scale(0.985)", filter: "blur(2px)" }}
              animate={{ opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0px)" }}
              exit={{ opacity: 0, transform: "translateY(-8px) scale(0.99)", filter: "blur(1px)" }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              {isIntro ? (
                <IntroSlide recipe={presentedRecipe} professionalMode={professionalMode} onStart={goNext} />
              ) : step ? (
                <StepGameSlide
                  recipe={presentedRecipe}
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
                  premiumMode={canGenerateImages}
                  visualMode={visualMode}
                  onVisualModeChange={setVisualOverride}
                  language={language}
                  generatingReferenceImage={Boolean(generatingStepImages[stepIdx])}
                  onVisualsResolved={(visuals) => void persistStepVisuals(stepIdx, visuals)}
                  onToggleBowlItem={toggleBowlItem}
                  onAddAllToBowl={addAllToBowl}
                  onToggleCheck={toggleCheck}
                  onToggleHelp={() => setHelpOpen((value) => !value)}
                  onNoteChange={setCurrentNote}
                  onMarkDone={markDone}
                  onResetStep={resetStep}
                  onGenerateReferenceImage={() => generateStepReferenceImage(stepIdx)}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer actions */}
        {!isIntro && (
          <div className="mt-5 flex items-center justify-between gap-3">
            <button 
              onClick={goPrev} 
              disabled={idx === 0}
              className="motion-press inline-flex h-12 min-w-32 items-center justify-center gap-2 rounded-full border border-[#e6ddd3] bg-white px-6 text-sm font-bold text-[#70675e] hover:bg-[#fff8f0] disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" /> {text("Previous", "Anterior")}
            </button>
            <button 
              onClick={goNext}
              disabled={idx >= total - 1}
              className="motion-press inline-flex h-12 min-w-36 items-center justify-center gap-2 rounded-full bg-[#ff642d] px-6 text-sm font-bold text-white shadow-[0_12px_24px_rgba(36,28,22,0.12)] hover:bg-[#f05a19] disabled:opacity-50"
            >
              {text("Next", "Siguiente")} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <AlertDialog open={finishConfirmOpen} onOpenChange={setFinishConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{text("Are you sure you want to finish?", "¿Seguro que quieres terminar?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {text("Some steps are still incomplete. You can keep cooking or finish now and return to the recipe.", "Aún quedan pasos sin marcar como completados. Puedes seguir cocinando o terminar ahora y volver a la receta.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{text("Keep cooking", "Seguir cocinando")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void finishCooking()} disabled={finishing}>
              {finishing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {text("Finish cooking", "Terminar de cocinar")}
            </AlertDialogAction>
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
        "motion-chip inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "border-[#ff642d] bg-[#ff642d] text-white shadow-[0_12px_24px_rgba(36,28,22,0.12)]"
          : "border-[#e6ddd3] bg-white text-[#4d453f] hover:bg-[#fff8f0]",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function IntroSlide({ recipe, professionalMode, onStart }: { recipe: Recipe; professionalMode: boolean; onStart: () => void }) {
  const { text } = useTranslation();
  return (
    <div className="rounded-[28px] border border-[#eee5db] bg-white p-8 shadow-[0_26px_70px_rgba(36,28,22,0.08)]">
      <div className="mx-auto max-w-2xl space-y-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#ffd6c4] bg-[#fff1e9] px-4 py-2 font-bold text-[#d94a1f]">
          <Gamepad2 className="h-5 w-5" /> {professionalMode ? text("Service ready", "Servicio preparado") : text("Cooking mission ready", "Misión de cocina lista")}
        </div>
        <h2 className="text-4xl font-heading font-bold text-[#333]">{professionalMode ? text("Execute the recipe in stages", "Ejecuta la receta por pases") : text("Ready to start?", "¿Todo preparado para empezar?")}</h2>
        <p className="text-lg text-[#6f665f]">
          {professionalMode
            ? text(`You have ${recipe.steps.length} stages. Control mise en place, doneness, temperature, and timing.`, `Tienes ${recipe.steps.length} pases. Controla mise en place, punto, temperatura y tiempos sin bloqueos didácticos.`)
            : text(`You have ${recipe.steps.length} challenges ahead. Follow the steps, fill the bowl, and use the timer.`, `Tienes ${recipe.steps.length} retos por delante. Recuerda seguir los pasos, llenar el bol y usar el temporizador.`)}
        </p>
        <Button onClick={onStart} className="motion-press mt-8 rounded-full bg-[#ff642d] px-8 py-6 text-lg font-bold text-white shadow-[0_14px_28px_rgba(36,28,22,0.14)] hover:bg-[#f05a19]">
          <ChefHat className="mr-2 h-6 w-6" /> {professionalMode ? text("Start service", "Empezar servicio") : text("Start cooking", "Empezar a cocinar")}
        </Button>
      </div>
    </div>
  );
}

function MissionRail({ recipe, currentIndex, completed }: { recipe: Recipe; currentIndex: number; completed: number[] }) {
  const { text } = useTranslation();
  return (
    <div className="w-full overflow-x-auto rounded-[22px] border border-[#eee5db] bg-white p-2 shadow-[0_12px_34px_rgba(36,28,22,0.05)]">
      <div className="flex min-w-max items-center gap-2">
        {recipe.steps.map((step, index) => {
          const done = completed.includes(index);
          const active = index === currentIndex;
          return (
            <div
              key={`${index}-${step.text}`}
              className={cn(
                "flex min-w-[132px] items-center gap-2 rounded-2xl px-4 py-3 transition-colors",
                active && "bg-[#ff642d] text-white shadow-[0_12px_24px_rgba(255,100,45,0.22)]",
                done && !active && "bg-[#eaf5ef] text-[#0f6b47]",
                !active && !done && "bg-[#f7f1ea] text-[#82766c]",
              )}
              title={buildStepTitle(step.text, index)}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black",
                  active && "bg-white text-[#ff642d]",
                  done && !active && "bg-[#28c76f] text-white",
                  !active && !done && "bg-white text-[#9b9086]",
                )}
              >
                {done && !active ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-black uppercase tracking-wide">{text("Stage", "Pase")} {index + 1}</span>
                <span className="block truncate text-sm font-bold">{buildStepTitle(step.text, index)}</span>
              </span>
            </div>
          );
        })}
      </div>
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
  premiumMode: boolean;
  visualMode: VisualMode;
  onVisualModeChange: (mode: VisualMode) => void;
  language: string;
  generatingReferenceImage: boolean;
  onVisualsResolved: (visuals: VisualElement[]) => void;
  onToggleBowlItem: (item: string) => void;
  onAddAllToBowl: () => void;
  onToggleCheck: (item: string) => void;
  onToggleHelp: () => void;
  onNoteChange: (value: string) => void;
  onMarkDone: () => void;
  onResetStep: () => void;
  onGenerateReferenceImage: () => void;
}) {
  const { text } = useTranslation();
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
    premiumMode,
    visualMode,
    onVisualModeChange,
    language,
    generatingReferenceImage,
    onVisualsResolved,
    onToggleBowlItem,
    onAddAllToBowl,
    onToggleCheck,
    onToggleHelp,
    onNoteChange,
    onMarkDone,
    onResetStep,
    onGenerateReferenceImage,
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
    const items = professionalMode ? [text("Mise en place checked", "Mise en place revisada")] : [text("I read the instruction", "Leí la instrucción")];
    if (step.visualCue) items.push(professionalMode ? text("Control point checked", "Punto de control revisado") : text("Visual cue checked", "Punto visual revisado"));
    if (step.timerSeconds > 0) items.push(professionalMode ? text("Timing under control", "Tiempo bajo control") : text("Timer ready", "Temporizador preparado"));
    return items;
  }, [professionalMode, step.timerSeconds, step.visualCue, text]);

  return (
    <div className="overflow-hidden rounded-[28px] border border-[#eee5db] bg-white shadow-[0_26px_70px_rgba(36,28,22,0.08)]">
      <div className="grid grid-cols-1 lg:grid-cols-[1.03fr_0.9fr_0.86fr]">
        <div className="flex min-w-0 flex-col justify-center space-y-5 p-6 sm:p-8 lg:border-r lg:border-[#f0e8df]">
          <div>
            <div className="mb-4 flex items-center gap-2 text-sm font-black uppercase tracking-wide text-[#ff642d]">
              <Target className="h-4 w-4" /> Pase {stepIndex + 1} de {recipe.steps.length}
            </div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-[34px] font-bold leading-[1.13] text-[#2f2924] sm:text-[42px]">{buildStepTitle(step.text, stepIndex)}</h2>
              {usesThermomix ? <span className="inline-flex h-8 items-center rounded-full border border-[#d9e8de] bg-[#eef7f2] px-3 text-xs font-black text-[#0f4b3a]">Thermomix</span> : null}
              {usesDolceGusto ? <span className="inline-flex h-8 items-center rounded-full border border-sky-200 bg-sky-50 px-3 text-xs font-black text-sky-800">Cafetera universal</span> : null}
            </div>
            <p className={cn("max-w-[54ch] leading-7 text-[#746b63]", handsFree ? "text-xl" : "text-base")}>{step.text}</p>
            <StepVisualDisplay
              stepText={step.text}
              ingredients={stepIngredients}
              language={language}
              mode={visualMode}
              onModeChange={onVisualModeChange}
              initialVisuals={step.visuals}
              stepImageUrl={step.imageUrl}
              onVisualsResolved={onVisualsResolved}
              photoContent={premiumMode ? (
              <StepReferenceImage
                recipeTitle={recipe.title}
                step={step}
                stepIndex={stepIndex}
                generating={generatingReferenceImage}
                onGenerate={onGenerateReferenceImage}
              />
              ) : undefined}
            />
            {stepInstructions.length > 0 ? <MachineInstructionWidget instructions={stepInstructions} measurementUnit={recipe.displayMeasurementUnit} compact /> : null}
            {stepInstructions.length === 0 && usesThermomix ? <ThermomixStepPanel step={step} compact /> : null}
            {stepInstructions.length === 0 && usesDolceGusto ? (
              <DolceGustoWaterGraph level={getDolceGustoWaterLevel(step)} step={step} compact />
            ) : null}
          </div>

          <div className="hidden gap-4">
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

          <div className="rounded-[20px] border border-[#f5dfc7] bg-[#fffcf5] p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-black text-[#cc8100]">
              <Sparkles className="w-4 h-4" /> {professionalMode ? "Punto de control" : "Pista de éxito"}
            </div>
            <p className="text-sm leading-6 text-[#6f6258]">{step.visualCue || "Remueve de vez en cuando para que se cocine parejo y no se pegue."}</p>
          </div>
        </div>

        <div className="relative flex min-h-[560px] flex-col items-center justify-center border-y border-[#f0e8df] px-6 py-8 lg:border-x lg:border-y-0">
          <div className="relative flex h-[260px] w-[260px] items-center justify-center sm:h-[300px] sm:w-[300px]">
            <svg className="absolute inset-0 h-full w-full -rotate-90 text-[#ff642d]" viewBox="0 0 300 300">
              <circle
                cx="150"
                cy="150"
                r="138"
                stroke="currentColor"
                strokeWidth="12"
                fill="none"
                strokeDasharray="867"
                strokeDashoffset={step.timerSeconds > 0 ? (867 - (timer.seconds / step.timerSeconds) * 867) : 0}
                strokeLinecap="round"
                className="transition-[stroke-dashoffset] duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)]"
              />
            </svg>
            <div className="absolute inset-[18px] rounded-full border border-[#fff2ea] bg-white shadow-inner" />
            <div className="absolute inset-[16px] flex items-center justify-center overflow-hidden rounded-full">
              <Soup className="h-28 w-28 text-[#ff7a45] drop-shadow-sm sm:h-32 sm:w-32" />
            </div>
            <Sparkles className="kitchen-loader-steam absolute top-12 left-10 text-[#e69b00] w-6 h-6" />
            <Sparkles className="absolute bottom-16 right-10 text-[#ff9b7d] w-4 h-4 opacity-80" />
            {completed ? (
              <span className="absolute right-8 top-8 flex h-10 w-10 items-center justify-center rounded-full bg-[#28c76f] text-white shadow-lg">
                <BadgeCheck className="h-5 w-5" />
              </span>
            ) : null}
          </div>

          <div className="mt-8 flex min-w-[220px] flex-col items-center rounded-full border border-[#eee5db] bg-white px-8 py-3 text-center shadow-[0_12px_30px_rgba(36,28,22,0.06)]">
            <div className="text-[42px] font-black leading-none tracking-tight text-[#ff642d]">
              {step.timerSeconds > 0 ? formatClock(timer.seconds) : "00:00"}
            </div>
            <div className="mt-1 text-[11px] font-black uppercase tracking-widest text-[#b4aaa1]">{text("Time remaining", "Tiempo restante")}</div>
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => timer.running ? timer.pause() : timer.start()}
              disabled={step.timerSeconds === 0 || timer.seconds === 0}
              className="motion-press inline-flex h-11 items-center gap-2 rounded-full border border-[#e8ded4] bg-white px-5 text-sm font-bold text-[#5f554e] hover:bg-[#fff8f0] disabled:opacity-50"
            >
              {timer.running ? <><Pause className="w-4 h-4" /> {text("Pause", "Pausar")}</> : <><Play className="w-4 h-4" /> {text("Start", "Iniciar")}</>}
            </button>
            <button
              type="button"
              onClick={timer.reset}
              disabled={step.timerSeconds === 0 || timer.seconds === step.timerSeconds}
              className="motion-press inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#e8ded4] bg-white text-[#7c7167] hover:bg-[#fff8f0] disabled:opacity-45"
              title={text("Reset timer", "Reiniciar temporizador")}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onMarkDone}
            className="motion-press mt-5 inline-flex h-12 min-w-[190px] items-center justify-center gap-2 rounded-full bg-[#ff642d] px-6 text-sm font-black text-white shadow-[0_14px_28px_rgba(255,100,45,0.22)] hover:bg-[#f05a19]"
          >
            <BadgeCheck className="h-4 w-4" />
            {text("Mark ready", "Marcar listo")}
          </button>
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          <BowlChallenge ingredients={stepIngredients} selected={selectedBowlItems} professionalMode={professionalMode} onToggle={onToggleBowlItem} onAddAll={onAddAllToBowl} />
          <StepChecklist items={checklist} selected={checkedItems} tools={tools} professionalMode={professionalMode} onToggle={onToggleCheck} />
        </div>
      </div>

      {notice && (
        <div className={cn("mx-5 mb-5 rounded-2xl border px-4 py-3 text-center text-sm font-bold", !professionalMode && missingCount > 0 ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-700")}>
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 border-t border-[#f0e8df] bg-[#fffdf9] p-5 md:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-2xl border border-[#eee5db] bg-white p-4">
          <div className="flex justify-between items-center cursor-pointer" onClick={onToggleHelp}>
            <div className="flex items-center gap-2 text-primary font-bold text-sm">
              <HelpCircle className="w-5 h-5" /> {professionalMode ? text("Technical help", "Consulta técnica") : text("Need help?", "¿Necesitas ayuda?")}
            </div>
            <div className="motion-press rounded-full border border-[#e8ded4] px-3 py-1 text-xs font-bold text-[#7c7167]">{helpOpen ? text("Hide", "Ocultar") : text("View", "Ver")}</div>
          </div>
          {helpOpen && <div className="mt-4"><HelpPanel recipe={recipe} step={step} /></div>}
        </div>

        <div className="relative flex items-start gap-3 rounded-2xl border border-[#eee5db] bg-white p-4">
          <StickyNote className="w-5 h-5 text-[#b4aaa1] mt-0.5" />
          <div className="flex-1">
            <div className="font-bold text-sm text-gray-700 mb-1">{professionalMode ? text("Execution notes", "Notas de ejecución") : text("Notes for this step", "Notas para este paso")}</div>
            <textarea
              value={note}
              onChange={(event) => onNoteChange(event.target.value)}
              className="min-h-[42px] w-full resize-none border-none bg-transparent text-sm text-[#746b63] outline-none placeholder:text-[#b4aaa1]"
              placeholder={professionalMode ? text("Doneness, salt adjustment, temperature, or technique change...", "Punto, ajuste de sal, temperatura o cambio de técnica...") : text("Write your notes or reminders here...", "Escribe aquí tus notas o recordatorios...")}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function StepReferenceImage({
  recipeTitle,
  step,
  stepIndex,
  generating,
  onGenerate,
}: {
  recipeTitle: string;
  step: RecipeStep;
  stepIndex: number;
  generating: boolean;
  onGenerate: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const autoRequestedRef = useRef(false);
  const { text } = useTranslation();
  const imageUrl = step.imageUrl?.trim() || "";
  const hasImage = Boolean(imageUrl && !imageFailed);
  const referenceText = step.visualReference?.trim()
    || step.visualCue?.trim()
    || text("Reference pending for this stage.", "Referencia pendiente para este pase.");

  useEffect(() => {
    setImageFailed(false);
    autoRequestedRef.current = false;
  }, [imageUrl, stepIndex, step.text]);

  useEffect(() => {
    if (!imageUrl && !generating && !autoRequestedRef.current) {
      autoRequestedRef.current = true;
      onGenerate();
    }
  }, [generating, imageUrl, onGenerate]);

  return (
    <section className="mt-5 overflow-hidden rounded-[20px] border border-[#eee5db] bg-[#fffdf9] shadow-[0_12px_28px_rgba(36,28,22,0.04)]">
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <div className="flex min-w-0 items-center gap-2 text-sm font-black text-[#332b25]">
          <ImageIcon className="h-4 w-4 text-[#ff642d]" />
          <span>{text("AI-generated reference", "Referencia generada con IA")}</span>
        </div>
        <span className="shrink-0 rounded-full border border-[#ffd6c4] bg-[#fff1e9] px-3 py-1 text-xs font-black text-[#d94a1f]">
          {text("Stage", "Pase")} {stepIndex + 1}
        </span>
      </div>

      <div className="m-4 overflow-hidden rounded-2xl border border-[#eee5db] bg-[#f7f1ea]">
        <div className="aspect-[16/10] w-full">
          {hasImage ? (
            <img
              src={imageUrl}
              alt={text(`Visual reference for step ${stepIndex + 1} of ${recipeTitle}`, `Referencia visual del paso ${stepIndex + 1} de ${recipeTitle}`)}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-5 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#ff642d] shadow-sm">
                {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
              </span>
              <p className="max-w-[30ch] text-sm font-semibold leading-6 text-[#6f6258]">{referenceText}</p>
              <button
                type="button"
                onClick={onGenerate}
                disabled={generating}
                className="motion-press inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#a63a1c] px-4 text-xs font-black text-white shadow-[0_10px_20px_rgba(255,100,45,0.18)] hover:bg-[#f05a19] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />}
                {generating ? text("Generating", "Generando") : text("Retry image", "Reintentar imagen")}
              </button>
            </div>
          )}
        </div>
      </div>

      {hasImage && referenceText ? (
        <p className="px-4 pb-4 text-sm font-semibold leading-6 text-[#6f6258]">{referenceText}</p>
      ) : null}
    </section>
  );
}

function BowlChallenge({ ingredients, selected, professionalMode, onToggle, onAddAll }: {
  ingredients: string[];
  selected: string[];
  professionalMode: boolean;
  onToggle: (item: string) => void;
  onAddAll: () => void;
}) {
  const { text } = useTranslation();
  return (
    <div className="rounded-[20px] border border-[#eee5db] bg-[#fffdf9] p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 font-black text-[#332b25]">
          <Soup className="w-5 h-5 text-[#f2a200]" /> {professionalMode ? "Mise en place" : text("Ingredients in play", "Ingredientes en juego")}
        </div>
        <button type="button" onClick={onAddAll} className="text-xs font-black text-[#ff642d] hover:underline">
          {professionalMode ? text("Mark ready", "Marcar listo") : text("Add all", "Añadir todo")}
        </button>
      </div>
      <div className="flex justify-center mb-5">
        <div className="relative flex h-20 w-36 items-center justify-center overflow-hidden rounded-b-full border border-t-0 border-[#eee5db] bg-white shadow-[0_12px_24px_rgba(36,28,22,0.05)]">
          <Heart className="absolute bottom-3 h-5 w-5 fill-current text-[#ff642d]" />
        </div>
      </div>
      {ingredients.length === 0 ? (
        <p className="text-sm text-gray-400 text-center">{professionalMode ? text("No additional mise en place.", "Sin mise en place adicional.") : text("You do not need extra ingredients here.", "No necesitas ingredientes extra aquí.")}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {ingredients.map((ing) => {
            const active = selected.includes(ing);
            return (
              <button key={ing} onClick={() => onToggle(ing)} className={cn("motion-chip flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold", active ? "border-green-200 bg-green-50 text-green-700" : "border-[#eee5db] bg-white text-[#6f665f] hover:border-[#d9cec4]")}>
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
    <div className="rounded-[20px] border border-[#eee5db] bg-white p-5 shadow-[0_12px_28px_rgba(36,28,22,0.04)]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 font-black text-[#332b25]">
          {professionalMode ? "Control de ejecución" : "Tu progreso"}
        </div>
        <ArrowRight className="w-4 h-4 text-gray-400" />
      </div>
      <div className="mb-5 flex items-center gap-2 text-sm font-medium text-[#746b63]">
        <CheckCircle2 className="w-4 h-4 text-green-500" /> {selected.length} {professionalMode ? "controles listos" : "requisitos listos"}
      </div>

      <div className="space-y-2 mb-5">
        {items.map((item) => {
          const active = selected.includes(item);
          return (
            <button key={item} type="button" onClick={() => onToggle(item)} className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-bold", active ? "border-green-200 bg-green-50 text-green-700" : "border-[#eee5db] bg-[#fffdf9] text-[#746b63]")}>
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
  const { text, language } = useTranslation();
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
        contextIngredients: getStepIngredients(recipe, step, language)
      });
      setAnswer(response);
      setQuestion("");
    } catch (error) {
      setAnswer("Hubo un problema conectando con el asistente. Inténtalo de nuevo más tarde.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-3 text-sm">
      <form onSubmit={handleSubmit} className="rounded-xl border border-primary/20 bg-secondary/60 p-3">
        <label htmlFor="cook-step-question" className="mb-2 block font-semibold text-foreground flex items-center gap-2">
          {text("Ask the AI assistant about this step", "Pregunta sobre este paso al Asistente IA")} <Sparkles className="w-4 h-4 text-primary" />
        </label>
        <div className="flex gap-2">
          <input
            id="cook-step-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            disabled={isLoading}
            className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            placeholder={text("E.g. how do I know when it is golden?", "Ej: ¿cómo sé si está dorado?")}
          />
          <button
            type="submit"
            disabled={isLoading || !question.trim()}
            className="motion-press flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 min-w-[110px]"
          >
            {isLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> {text("Thinking", "Pensando")}</> : text("Ask", "Preguntar")}
          </button>
        </div>
        {answer && (
          <div className="mt-3 rounded-xl bg-white p-3 leading-6 text-gray-700 whitespace-pre-wrap border border-gray-100 shadow-sm flex items-start gap-3">
            <ChefHat className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <AssistantAnswer answer={answer} />
          </div>
        )}
      </form>

      <HelpBlock title={text("Look for", "Ahora busca")} items={[step.visualCue || text("A texture and color consistent with the instruction.", "Una textura y color coherentes con la instrucción.")]} />
      {done.length > 0 && <HelpBlock title={text("Ready when", "Listo cuando")} items={done} />}
      {mistakes.length > 0 && <HelpBlock title={text("Avoid", "Evita")} items={mistakes} />}
      {substitutions.length > 0 && <HelpBlock title={text("Substitutions", "Sustituciones")} items={substitutions} />}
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

function getStepIngredients(recipe: Recipe, step: RecipeStep, language: string): string[] {
  const text = normalizeText(step.text);
  const stepIngsNormalized = step.stepIngredients.map(normalizeText);
  
  const matchedFromRecipe = recipe.ingredients
    .filter((ingredient) => {
       const ingName = normalizeText(ingredient.name);
       return text.includes(ingName) || stepIngsNormalized.some(s => s.includes(ingName) || ingName.includes(s));
    })
    .map((ingredient) => cleanLabel(`${formatIngredientMeasurement(ingredient, recipe.displayMeasurementUnit ?? inferMeasurementUnit(recipe.ingredients), language)} ${ingredient.name}`));
    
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
