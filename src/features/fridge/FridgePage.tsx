import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  CakeSlice,
  CheckCircle2,
  Coffee,
  ImagePlus,
  Loader2,
  Moon,
  Pencil,
  Plus,
  Refrigerator,
  Save,
  Sparkles,
  SunMedium,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { PageHeader } from "@/components/PageHeader";
import { AIGenerationPanel } from "@/components/AIGenerationPanel";
import { MeasurementUnitSelector } from "@/components/MeasurementUnitSelector";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { Seo } from "@/components/Seo";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { useInvalidateUsage, useUsageLimits } from "@/features/freemium/useUsageLimits";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { useRecipeGenerator } from "@/features/recipe-generator/useRecipeGenerator";
import { useTranslation } from "@/i18n/LanguageProvider";
import { useFridgeInventory, useFridgeInventoryMutations } from "@/hooks/useFridgeInventory";
import {
  formatInventoryForRecipe,
  type FridgeCandidate,
  type FridgeInventoryItem,
  type FridgeUnit,
} from "@/models/fridgeInventory";
import { fridgeInventoryService } from "@/services/fridgeInventoryService";
import { requestEnvironmentCamera, stopCameraStream } from "@/services/cameraService";
import type { MeasurementUnit } from "@/models/measurementUnit";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const UNITS: FridgeUnit[] = ["unit", "g", "kg", "ml", "l"];
const SUGGESTIONS = ["Huevos", "Leche", "Tomate", "Cebolla", "Queso", "Pollo", "Yogur", "Calabacín"];
const MEAL_TYPES = [
  { value: "breakfast", english: "Breakfast", spanish: "Desayuno", icon: Coffee },
  { value: "lunch", english: "Lunch", spanish: "Almuerzo", icon: SunMedium },
  { value: "dinner", english: "Dinner", spanish: "Cena", icon: Moon },
  { value: "dessert", english: "Dessert", spanish: "Postre", icon: CakeSlice },
] as const;
type FridgeMealType = typeof MEAL_TYPES[number]["value"];

function unitLabel(unit: FridgeUnit, language: string, quantity: number): string {
  if (unit !== "unit") return unit;
  if (language === "es") return quantity === 1 ? "unidad" : "unidades";
  return quantity === 1 ? "unit" : "units";
}

function fileToOptimizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("El archivo debe ser una imagen."));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error("La foto debe pesar menos de 8 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la foto."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("La foto no tiene un formato compatible."));
      image.onload = () => {
        const maxEdge = 1280;
        const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("No se pudo preparar la foto."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function emptyCandidate(): FridgeCandidate {
  return { name: "", quantity: 1, unit: "unit", confidence: null };
}

export default function FridgePage() {
  const navigate = useNavigate();
  const generator = useRecipeGenerator();
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const inventory = useFridgeInventory(user?.uid);
  const mutations = useFridgeInventoryMutations(user?.uid);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const submittingRef = useRef(false);
  const [manual, setManual] = useState<FridgeCandidate>(emptyCandidate);
  const [scanItems, setScanItems] = useState<FridgeCandidate[]>([]);
  const [photoPreview, setPhotoPreview] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [servings, setServings] = useState(2);
  const [mealType, setMealType] = useState<FridgeMealType>("lunch");
  const [measurementUnit, setMeasurementUnit] = useState<MeasurementUnit>("grams");
  const [premiumOpen, setPremiumOpen] = useState(false);
  const { language, text } = useTranslation();

  const items = useMemo(() => inventory.data ?? [], [inventory.data]);
  const recipeIngredients = useMemo(() => formatInventoryForRecipe(items), [items]);
  const visibleNames = useMemo(() => items.filter((item) => item.quantity > 0).map((item) => item.name), [items]);
  const manualValid = Boolean(manual.name.trim() && Number.isFinite(manual.quantity) && manual.quantity > 0);

  const closeCamera = () => {
    stopCameraStream(cameraStreamRef.current);
    cameraStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
  };

  useEffect(() => {
    if (cameraOpen && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [cameraOpen]);

  useEffect(() => () => stopCameraStream(cameraStreamRef.current), []);

  const resetPhoto = () => {
    setPhotoPreview("");
    setScanItems([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openCamera = async () => {
    if (cameraStarting || analyzing) return;
    setCameraStarting(true);
    try {
      closeCamera();
      cameraStreamRef.current = await requestEnvironmentCamera();
      setCameraOpen(true);
    } catch (error) {
      const denied = error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError");
      toast.error(denied
        ? text("Camera permission was denied. Allow it in your browser settings.", "No se ha permitido la cámara. Actívala en los ajustes del navegador.")
        : text("This browser cannot open the camera directly. Use Choose a photo instead.", "Este navegador no puede abrir la cámara directamente. Usa Elegir una foto."));
    } finally {
      setCameraStarting(false);
    }
  };

  const handlePhoto = async (file: File | undefined) => {
    if (!file || analyzing) return;
    setAnalyzing(true);
    setScanItems([]);
    try {
      const imageDataUrl = await fileToOptimizedDataUrl(file);
      setPhotoPreview(imageDataUrl);
      const result = await fridgeInventoryService.analyzePhoto(imageDataUrl, language);
      setScanItems(result.items);
      if (result.warnings[0]) toast.info(result.warnings[0]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not analyze the photo.", "No se pudo analizar la foto."));
    } finally {
      setAnalyzing(false);
    }
  };

  const captureCameraPhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      toast.error(text("The camera is not ready yet.", "La cámara todavía no está lista."));
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob) {
      toast.error(text("The photo could not be captured.", "No se pudo capturar la foto."));
      return;
    }
    const file = new File([blob], "fridge-camera.jpg", { type: "image/jpeg" });
    closeCamera();
    await handlePhoto(file);
  };

  const saveScan = async () => {
    const valid = scanItems.filter((item) => item.name.trim() && item.quantity > 0);
    if (valid.length === 0) {
      toast.error(text("Keep at least one detected ingredient.", "Conserva al menos un ingrediente detectado."));
      return;
    }
    try {
      await mutations.save.mutateAsync({ candidates: valid, source: "camera" });
      toast.success(text("Fridge inventory saved.", "Inventario de la nevera guardado."));
      resetPhoto();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not save the inventory.", "No se pudo guardar el inventario."));
    }
  };

  const addManual = async (candidate = manual) => {
    if (!candidate.name.trim() || !Number.isFinite(candidate.quantity) || candidate.quantity <= 0) {
      toast.error(text("Enter an ingredient and a quantity greater than zero.", "Introduce un ingrediente y una cantidad mayor que cero."));
      return;
    }
    try {
      await mutations.save.mutateAsync({ candidates: [{ ...candidate, confidence: null }], source: "manual" });
      setManual(emptyCandidate());
      toast.success(text("Ingredient saved.", "Ingrediente guardado."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not save the ingredient.", "No se pudo guardar el ingrediente."));
    }
  };

  const generateRecipe = async () => {
    if (submittingRef.current || generator.isPending || usage.loading) return;
    submittingRef.current = true;
    if (recipeIngredients.length === 0) {
      toast.error(text("Add at least one ingredient.", "Añade al menos un ingrediente."));
      submittingRef.current = false;
      return;
    }
    if (!usage.canUseFridge || !usage.canGenerate) {
      setPremiumOpen(true);
      submittingRef.current = false;
      return;
    }
    try {
      const recipe = await generator.mutateAsync({
        mainIngredient: "",
        desiredDish: "",
        recipeDetails: "",
        servings,
        measurementUnit,
        availableTools: profile?.preferences.tools ?? [],
        unavailableTools: [],
        avoidedTools: [],
        dietaryRestrictions: [
          ...(profile?.preferences.dietPresets ?? []),
          ...(profile?.preferences.intolerances ?? []).map((item) => `Sin ${item.toLowerCase()}`),
        ],
        availableIngredients: recipeIngredients,
        prioritizeFridge: true,
        mealType,
        mode: "fridge",
        language: profile?.preferences.preferredLanguage ?? "en",
      });
      if (user && !usage.isPremium) invalidateUsage();
      setRecipe(recipe);
      toast.success(text("Recipe ready with what you have.", "Receta lista con lo que tienes."));
      navigate("/recipe");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not generate the recipe.", "No se pudo generar la receta."));
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div className="pb-8">
      <Seo
        title={text("Smart fridge - NotCooked", "Nevera inteligente - NotCooked")}
        description={text("Save what is in your fridge, scan it with a photo and cook from your inventory.", "Guarda lo que tienes, escanéalo con una foto y cocina desde tu inventario.")}
        path="/fridge"
        noIndex
      />
      <PageHeader
        title={text("What is in my fridge?", "¿Qué hay en mi nevera?")}
        subtitle={text("Your inventory stays saved and only decreases when you finish cooking.", "Tu inventario queda guardado y solo disminuye cuando terminas de cocinar.")}
      />

      <div className="mb-6 max-w-md"><UsageStatusCard /></div>

      <SectionCard
        title={text("Scan your fridge", "Escanea tu nevera")}
        icon={<Camera className="h-5 w-5" />}
        className="mb-6 overflow-hidden"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => void handlePhoto(event.target.files?.[0])}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Button type="button" size="lg" className="min-h-12" onClick={() => void openCamera()} disabled={analyzing || cameraStarting}>
            {cameraStarting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Camera className="mr-2 h-5 w-5" />}
            {text("Take a fridge photo", "Hacer foto de mi nevera")}
          </Button>
          <Button type="button" size="lg" variant="outline" className="min-h-12" onClick={() => fileInputRef.current?.click()} disabled={analyzing}>
            <Upload className="mr-2 h-5 w-5" />
            {text("Choose a photo", "Elegir una foto")}
          </Button>
        </div>

        {cameraOpen ? (
          <div
            className="mt-5 overflow-hidden rounded-2xl border border-primary/25 bg-foreground p-3 shadow-soft"
            role="dialog"
            aria-modal="true"
            aria-label={text("Fridge camera", "Cámara de la nevera")}
          >
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="max-h-[65vh] w-full rounded-xl bg-black object-contain"
              onLoadedMetadata={(event) => void event.currentTarget.play()}
            />
            <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={closeCamera}>
                <X className="mr-2 h-4 w-4" />
                {text("Close camera", "Cerrar cámara")}
              </Button>
              <Button type="button" onClick={() => void captureCameraPhoto()}>
                <Camera className="mr-2 h-4 w-4" />
                {text("Capture photo", "Capturar foto")}
              </Button>
            </div>
          </div>
        ) : null}

        {analyzing ? (
          <div className="mt-5 flex items-center gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-4" role="status">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </span>
            <div>
              <p className="font-bold">{text("Reading visible ingredients", "Leyendo ingredientes visibles")}</p>
              <p className="text-sm text-muted-foreground">{text("The photo is not stored. You will review everything before saving.", "La foto no se almacena. Revisarás todo antes de guardar.")}</p>
            </div>
          </div>
        ) : null}

        {photoPreview && !analyzing ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-[220px_1fr]">
            <div className="relative overflow-hidden rounded-2xl border bg-muted">
              <img src={photoPreview} alt={text("Fridge scan preview", "Vista previa de la nevera")} className="h-48 w-full object-cover lg:h-full" />
              <Button type="button" size="icon" variant="secondary" className="absolute right-2 top-2" onClick={resetPhoto} aria-label={text("Discard photo", "Descartar foto")}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div>
              <div className="mb-3 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-accent" />
                <h3 className="text-lg font-extrabold">{text("Review detected items", "Revisa lo detectado")}</h3>
              </div>
              {scanItems.length > 0 ? (
                <div className="space-y-3">
                  {scanItems.map((candidate, index) => (
                    <CandidateEditor
                      key={`${candidate.name}-${index}`}
                      candidate={candidate}
                      language={language}
                      onChange={(next) => setScanItems((current) => current.map((item, itemIndex) => itemIndex === index ? next : item))}
                      onRemove={() => setScanItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                    />
                  ))}
                  <Button type="button" className="w-full sm:w-auto" onClick={() => void saveScan()} disabled={mutations.save.isPending}>
                    {mutations.save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    {text("Save to my fridge", "Guardar en mi nevera")}
                  </Button>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
                  {text("No clear foods were detected. Try another photo or add them manually.", "No se detectaron alimentos claros. Prueba otra foto o añádelos manualmente.")}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <SectionCard title={text("In your fridge", "En tu nevera")} icon={<Refrigerator className="h-5 w-5" />}>
          <form
            className="mb-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_110px_110px_auto]"
            onSubmit={(event) => { event.preventDefault(); void addManual(); }}
          >
            <Input
              value={manual.name}
              onChange={(event) => setManual({ ...manual, name: event.target.value })}
              placeholder={text("Ingredient", "Ingrediente")}
              aria-label={text("Ingredient name", "Nombre del ingrediente")}
              maxLength={80}
            />
            <Input
              type="number"
              min="0.001"
              step="0.001"
              value={manual.quantity}
              onChange={(event) => setManual({ ...manual, quantity: Number(event.target.value) })}
              aria-label={text("Quantity", "Cantidad")}
            />
            <UnitSelect value={manual.unit} onChange={(unit) => setManual({ ...manual, unit })} language={language} />
            <Button type="submit" variant="outline" disabled={!manualValid || mutations.save.isPending} aria-label={text("Save ingredient", "Guardar ingrediente")}>
              <Plus className="h-4 w-4" />
            </Button>
          </form>

          {inventory.isLoading ? (
            <div className="space-y-3" aria-label={text("Loading inventory", "Cargando inventario")}>
              {[0, 1, 2].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl bg-muted" />)}
            </div>
          ) : inventory.isError ? (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
              <p className="font-bold text-destructive">{text("The inventory could not be loaded.", "No se pudo cargar el inventario.")}</p>
              <Button type="button" variant="outline" className="mt-3" onClick={() => void inventory.refetch()}>{text("Try again", "Reintentar")}</Button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-8 text-center">
              <ImagePlus className="mx-auto h-8 w-8 text-primary" />
              <p className="mt-3 font-extrabold">{text("Your fridge is ready to be filled", "Tu nevera está lista para llenarse")}</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{text("Take a photo or add the first ingredient manually. It will stay saved for future recipes.", "Haz una foto o añade el primer ingrediente. Quedará guardado para próximas recetas.")}</p>
            </div>
          ) : (
            <div className="divide-y">
              {items.map((item) => (
                <InventoryRow
                  key={item.id}
                  item={item}
                  language={language}
                  saving={mutations.update.isPending || mutations.remove.isPending}
                  onSave={(patch) => mutations.update.mutateAsync({ itemId: item.id, patch })}
                  onRemove={() => mutations.remove.mutateAsync(item.id)}
                />
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {SUGGESTIONS.filter((suggestion) => !items.some((item) => item.name.toLowerCase() === suggestion.toLowerCase())).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="motion-chip rounded-full border bg-card px-3 py-1.5 text-sm font-semibold hover:border-primary/50 hover:bg-primary/5"
                onClick={() => void addManual({ name: suggestion, quantity: 1, unit: "unit", confidence: null })}
              >
                + {suggestion}
              </button>
            ))}
          </div>
        </SectionCard>

        <aside className="space-y-5">
          <div className="fridge-stage" aria-hidden="true">
            <div className={`fridge-illustration ${visibleNames.length > 0 || generator.isPending ? "is-open" : ""}`}>
              <div className="fridge-cabinet">
                <div className="fridge-shelf shelf-top" />
                <div className="fridge-shelf shelf-bottom" />
                <div className="fridge-drawer" />
              </div>
              <div className="fridge-door"><div className="fridge-handle" /><div className="fridge-note">{text("AI", "IA")}</div></div>
              {generator.isPending ? <div className="fridge-glow" /> : null}
            </div>
          </div>
          <SectionCard title={text("Cook from your fridge", "Cocina con tu nevera")}>
            <fieldset className="mb-5">
              <legend className="mb-2 text-sm font-semibold">
                {text("What do you want to prepare?", "¿Qué quieres preparar?")}
              </legend>
              <RadioGroup
                value={mealType}
                onValueChange={(value) => setMealType(value as FridgeMealType)}
                className="grid grid-cols-2 gap-2"
                aria-label={text("Meal type", "Tipo de comida")}
              >
                {MEAL_TYPES.map((option) => {
                  const Icon = option.icon;
                  return (
                    <Label
                      key={option.value}
                      htmlFor={`fridge-meal-${option.value}`}
                      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm font-semibold transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/10"
                    >
                      <RadioGroupItem id={`fridge-meal-${option.value}`} value={option.value} />
                      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{language === "es" ? option.spanish : option.english}</span>
                    </Label>
                  );
                })}
              </RadioGroup>
            </fieldset>
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">{text("Servings", "Raciones")}</span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" onClick={() => setServings(Math.max(1, servings - 1))} aria-label={text("Decrease servings", "Reducir raciones")}>-</Button>
                <span className="min-w-8 text-center text-xl font-bold tabular-nums">{servings}</span>
                <Button type="button" variant="outline" size="icon" onClick={() => setServings(Math.min(20, servings + 1))} aria-label={text("Increase servings", "Aumentar raciones")}>+</Button>
              </div>
            </div>
            <div className="mb-5">
              <MeasurementUnitSelector
                idPrefix="fridge-measurement"
                value={measurementUnit}
                onChange={setMeasurementUnit}
              />
            </div>
            <PremiumButton className="w-full" onClick={() => void generateRecipe()} disabled={generator.isPending || usage.loading || items.length === 0}>
              {generator.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              {text("Create with what I have", "Crear con lo que tengo")}
            </PremiumButton>
          </SectionCard>
        </aside>
      </div>

      {generator.isPending ? (
        <div className="mt-6">
          <AIGenerationPanel
            title={text("Combining your inventory", "Combinando tu inventario")}
            description={text("We prioritize what you have and only add essential purchases.", "Priorizamos lo que tienes y solo añadimos compras imprescindibles.")}
            steps={[text("Fridge", "Nevera"), text("Recipe", "Receta"), text("Shopping", "Compra")]}
          />
        </div>
      ) : null}

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title={text("You reached the free limit", "Has alcanzado el límite gratuito")}
        description={text("Go Premium to keep creating recipes from your fridge.", "Hazte Premium para seguir creando recetas desde tu nevera.")}
      />
    </div>
  );
}

function UnitSelect({ value, onChange, language }: { value: FridgeUnit; onChange: (unit: FridgeUnit) => void; language: string }) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value as FridgeUnit)}
      className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      aria-label={language === "es" ? "Unidad" : "Unit"}
    >
      {UNITS.map((unit) => <option key={unit} value={unit}>{unitLabel(unit, language, 2)}</option>)}
    </select>
  );
}

function CandidateEditor({ candidate, language, onChange, onRemove }: {
  candidate: FridgeCandidate;
  language: string;
  onChange: (candidate: FridgeCandidate) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_100px_100px_auto]">
      <Input value={candidate.name} onChange={(event) => onChange({ ...candidate, name: event.target.value })} aria-label={language === "es" ? "Ingrediente detectado" : "Detected ingredient"} />
      <Input type="number" min="0.001" step="0.001" value={candidate.quantity} onChange={(event) => onChange({ ...candidate, quantity: Number(event.target.value) })} aria-label={language === "es" ? "Cantidad detectada" : "Detected quantity"} />
      <UnitSelect value={candidate.unit} onChange={(unit) => onChange({ ...candidate, unit })} language={language} />
      <Button type="button" variant="ghost" size="icon" onClick={onRemove} aria-label={language === "es" ? `Quitar ${candidate.name}` : `Remove ${candidate.name}`}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

function InventoryRow({ item, language, saving, onSave, onRemove }: {
  item: FridgeInventoryItem;
  language: string;
  saving: boolean;
  onSave: (patch: Pick<FridgeCandidate, "name" | "quantity" | "unit">) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: item.name, quantity: item.quantity, unit: item.unit });

  const save = async () => {
    try {
      await onSave(draft);
      setEditing(false);
      toast.success(language === "es" ? "Ingrediente actualizado." : "Ingredient updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : language === "es" ? "No se pudo actualizar." : "Could not update.");
    }
  };

  const remove = async () => {
    try {
      await onRemove();
      toast.success(language === "es" ? "Ingrediente eliminado." : "Ingredient removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : language === "es" ? "No se pudo eliminar." : "Could not remove.");
    }
  };

  if (editing) {
    return (
      <div className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_100px_100px_auto]">
        <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} aria-label={language === "es" ? "Ingrediente" : "Ingredient"} />
        <Input type="number" min="0" step="0.001" value={draft.quantity} onChange={(event) => setDraft({ ...draft, quantity: Number(event.target.value) })} aria-label={language === "es" ? "Cantidad" : "Quantity"} />
        <UnitSelect value={draft.unit} onChange={(unit) => setDraft({ ...draft, unit })} language={language} />
        <Button type="button" size="icon" onClick={() => void save()} disabled={saving} aria-label={language === "es" ? "Guardar cambios" : "Save changes"}>
          <Save className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-16 items-center gap-3 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><CheckCircle2 className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{item.name}</p>
        <p className="text-sm text-muted-foreground">{item.quantity} {unitLabel(item.unit, language, item.quantity)}</p>
      </div>
      <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(true)} aria-label={language === "es" ? `Editar ${item.name}` : `Edit ${item.name}`}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={() => void remove()} disabled={saving} aria-label={language === "es" ? `Eliminar ${item.name}` : `Delete ${item.name}`}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
