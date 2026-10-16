import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { BookOpen, ChefHat, Euro, Save, Loader2, Lightbulb, AlertTriangle, CheckCircle2, Sparkles, Utensils, ImageIcon, ShoppingBasket, StickyNote, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { PremiumButton } from "@/components/PremiumButton";
import { LoadingView } from "@/components/LoadingView";
import { EmptyState } from "@/components/EmptyState";
import { GENERATED_RECIPE_SESSION_KEY, useRecipeStore } from "./recipeStore";
import { useAuthStore } from "@/features/auth/authStore";
import { recipeRepository } from "@/repositories/recipeRepository";
import { RecipeDetails } from "./RecipeDetails";
import { RecipeVideoCard } from "./RecipeVideoCard";
import { ServingAdjuster } from "./ServingAdjuster";
import { IngredientEditor } from "./IngredientEditor";
import { ToolEditor } from "./ToolEditor";
import { RecipeNotesEditor } from "./RecipeNotesEditor";
import { NutritionAnalysis } from "./NutritionAnalysis";
import { PdfExportButton } from "@/features/pdf-export/PdfExportButton";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { useUsageLimits, useInvalidateUsage } from "@/features/freemium/useUsageLimits";
import { recipeImageService } from "@/services/recipeImageService";
import { recipeImageStorageService } from "@/services/recipeImageStorageService";
import { Seo } from "@/components/Seo";
import { geminiRecipeAIService } from "@/services/geminiRecipeAIService";
import { shoppingListService } from "@/services/shoppingListService";
import {
  ThermomixStepBadge,
  stepUsesDolceGusto,
  stepUsesThermomix,
} from "@/components/KitchenStepIndicators";
import { MachineInstructionWidget } from "@/components/MachineInstructionWidget";
import { useTranslation } from "@/i18n/LanguageProvider";
import { MeasurementUnitSelector } from "@/components/MeasurementUnitSelector";
import { formatIngredientMeasurement, formatMeasurementText, inferMeasurementUnit } from "@/services/recipeMeasurementService";

export default function RecipeViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const recipe = useRecipeStore((s) => s.current);
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const patch = useRecipeStore((s) => s.patch);
  const setMeasurementUnit = useRecipeStore((s) => s.setMeasurementUnit);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const { text, language } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [genImg, setGenImg] = useState(false);
  const [genFull, setGenFull] = useState(false);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [genFullAttempted, setGenFullAttempted] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [savingCover, setSavingCover] = useState(false);
  const hasBeginnerGuide = Boolean(
    recipe?.beginnerGuide
    && (
      recipe.beginnerGuide.level
      || recipe.beginnerGuide.techniques.length > 0
      || recipe.beginnerGuide.safetyWarnings.length > 0
    ),
  );
  const hasBudget = Boolean(
    recipe?.budget
    && (
      recipe.budget.estimatedTotalEuros > 0
      || recipe.budget.estimatedPerServingEuros > 0
      || recipe.budget.savingTips.length > 0
    ),
  );
  const hasStudentShopping = Boolean(
    recipe?.studentShopping
    && (
      recipe.studentShopping.buyOnlyIfMissing.length > 0
      || recipe.studentShopping.pantryBasics.length > 0
      || recipe.studentShopping.cheapSwaps.length > 0
    ),
  );
  const isTutorialRecipe = recipe?.id === "tutorial-arroz-con-pollo" || recipe?.tags?.includes("tutorial");

  const invalidateSavedRecipes = () => {
    if (!user) return;
    queryClient.invalidateQueries({ queryKey: ["recipes", user.uid] });
  };

  useEffect(() => {
    setImageLoadFailed(false);
  }, [recipe?.coverImageUrl, recipe?.imageUrl]);

  useEffect(() => {
    if (recipe) return;
    const stored = sessionStorage.getItem(GENERATED_RECIPE_SESSION_KEY);
    if (!stored) return;
    try {
      setRecipe(JSON.parse(stored));
    } catch {
      sessionStorage.removeItem(GENERATED_RECIPE_SESSION_KEY);
    }
  }, [recipe, setRecipe]);

  useEffect(() => {
    if (id && user && (!recipe || recipe.id !== id)) {
      setLoading(true);
      recipeRepository.get(user.uid, id)
        .then((r) => { if (r) setRecipe(r); else toast.error(text("Recipe not found", "Receta no encontrada")); })
        .catch(() => toast.error(text("Could not load", "No se pudo cargar")))
        .finally(() => setLoading(false));
    }
  }, [id, user, recipe, setRecipe, text]);

  // If a legacy recipe was persisted without full content,
  // lazily generate the full recipe (steps, key points, etc.) and persist it.
  useEffect(() => {
    if (!recipe || !user || genFull || genFullAttempted === recipe.id) return;
    if (recipe.steps.length > 0) return;
    setGenFull(true);
    setGenFullAttempted(recipe.id || "new");
    const dish = recipe.title;
    const mainIngredient = recipe.ingredients[0]?.name ?? "";
    geminiRecipeAIService
      .generateRecipe({
        mainIngredient,
        desiredDish: dish,
        recipeDetails: "",
        servings: recipe.servings || 2,
        availableTools: [],
        unavailableTools: [],
        avoidedTools: [],
        dietaryRestrictions: [],
        availableIngredients: recipe.ingredients.map((i) => i.name),
        mode: "classic",
        language: "es",
      })
      .then(async (full) => {
        const merged = { ...full, id: recipe.id, title: recipe.title, imageUrl: recipe.imageUrl ?? full.imageUrl };
        setRecipe(merged);
        if (recipe.id) {
          try {
            const id = await recipeRepository.save(user.uid, merged);
            setRecipe({ ...merged, id });
            invalidateSavedRecipes();
          } catch { /* keep in-memory copy */ }
        }
      })
      .catch(() => toast.error(text("Could not complete the recipe", "No se pudo completar la receta")))
      .finally(() => setGenFull(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id, recipe?.title, user?.uid]);

  if (loading) return <LoadingView label={text("Loading recipe...", "Cargando receta...")} />;
  if (!recipe) {
    return (
      <EmptyState
        title={text("No recipe loaded", "Sin receta cargada")}
        description={text("Generate a new recipe to get started.", "Genera una nueva receta para empezar.")}
        action={<PremiumButton onClick={() => navigate("/generate")}><Sparkles className="mr-2 h-4 w-4" />{text("Generate recipe", "Generar receta")}</PremiumButton>}
      />
    );
  }

  const handleSave = async () => {
    if (!user) return;
    // Only block when saving a NEW recipe (no id) and free limit reached
    if (!recipe.id && !usage.canSave) {
      setPremiumOpen(true);
      return;
    }
    setSaving(true);
    try {
      const id = await recipeRepository.save(user.uid, recipe);
      setRecipe({ ...recipe, id });
      invalidateUsage();
      invalidateSavedRecipes();
      toast.success(text("Recipe saved", "Receta guardada"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : text("Could not save", "No se pudo guardar"));
    } finally {
      setSaving(false);
    }
  };

  const handleShoppingList = async () => {
    if (!user) return;
    try {
      let target = recipe;
      if (!target.id) {
        const id = await recipeRepository.save(user.uid, target);
        target = { ...target, id };
        setRecipe(target);
        invalidateSavedRecipes();
      }
      const listId = await shoppingListService.createFromRecipe(user.uid, target);
      toast.success(text("Shopping list generated", "Lista de la compra generada"));
      navigate(`/shopping-list?list=${listId}`);
    } catch {
      toast.error(text("Could not generate the shopping list", "No se pudo generar la lista de compra"));
    }
  };

  const handleGenerateImage = async () => {
    if (!recipe || (recipe.imageUrl && !imageLoadFailed) || genImg) return;
    if (isTutorialRecipe) {
      toast.info(text("Images are unavailable in the tutorial because this recipe is loaded from cache.", "En el tutorial no se pueden generar imágenes. Esta receta se carga desde cache para no consumir IA."));
      return;
    }
    setGenImg(true);
    try {
      const url = await recipeImageService.forRecipe(recipe);
      if (url) {
        const updated = { ...recipe, imageUrl: url };
        patch({ imageUrl: url });
        if (user && recipe.id) {
          await recipeRepository.save(user.uid, updated);
          invalidateSavedRecipes();
        }
        toast.success(text("Image generated", "Imagen generada"));
      } else {
        toast.error(text("Could not generate the image", "No se pudo generar la imagen"));
      }
    } finally {
      setGenImg(false);
    }
  };

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file || !recipe || !user) return;
    if (!file.type.startsWith("image/")) {
      toast.error(text("Choose an image file.", "Elige un archivo de imagen."));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(text("The cover image must be under 8 MB.", "La imagen de portada debe pesar menos de 8 MB."));
      return;
    }

    setSavingCover(true);
    try {
      const imageUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("IMAGE_READ_FAILED"));
        reader.onerror = () => reject(new Error("IMAGE_READ_FAILED"));
        reader.readAsDataURL(file);
      });
      const coverImageUrl = await recipeImageStorageService.persist(imageUrl);
      const updated = { ...recipe, coverImageUrl, imageUrl: recipe.imageUrl ?? coverImageUrl };
      const id = await recipeRepository.save(user.uid, updated);
      setRecipe({ ...updated, id });
      invalidateSavedRecipes();
      toast.success(text("Cover image saved", "Imagen de portada guardada"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not save the cover image", "No se pudo guardar la imagen de portada"));
    } finally {
      setSavingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  };

  const handleSaveNotes = async (notes: string) => {
    if (!user) {
      toast.error(text("Sign in to save notes", "Inicia sesi\u00f3n para guardar notas"));
      return;
    }
    if (!recipe.id && !usage.canSave) {
      setPremiumOpen(true);
      return;
    }

    setSavingNotes(true);
    try {
      const updated = { ...recipe, notes };
      const savedId = await recipeRepository.save(user.uid, updated);
      setRecipe({ ...updated, id: savedId });
      if (!recipe.id) invalidateUsage();
      invalidateSavedRecipes();
      toast.success(text("Note saved", "Nota guardada"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not save the note", "No se pudo guardar la nota"));
    } finally {
      setSavingNotes(false);
    }
  };
  const machineInstructions = recipe.machineInstructions ?? [];
  const displayMeasurementUnit = recipe.displayMeasurementUnit ?? inferMeasurementUnit(recipe.ingredients);
  const servingScale = recipe.servings / (recipe.baseServings ?? recipe.servings);

  return (
    <div className="space-y-6">
      <Seo
        title={`${recipe.title} — NotCooked`}
        description={(typeof recipe.summary === "string" ? recipe.summary : recipe.summary?.whatItIs) || text(`${recipe.title} recipe with ingredients, steps and key techniques.`, `Receta de ${recipe.title} con ingredientes, pasos y técnicas clave.`)}
        path={recipe.id ? `/recipe/${recipe.id}` : "/recipe"}
        image={recipe.coverImageUrl ?? recipe.imageUrl}
        type="article"
        noIndex
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Recipe",
          name: recipe.title,
          description: typeof recipe.summary === "string" ? recipe.summary : recipe.summary?.whatItIs,
          image: (recipe.coverImageUrl ?? recipe.imageUrl) ? [recipe.coverImageUrl ?? recipe.imageUrl] : undefined,
          recipeYield: text(`${recipe.servings} servings`, `${recipe.servings} raciones`),
          recipeIngredient: recipe.ingredients.map((i) => `${formatIngredientMeasurement(i, displayMeasurementUnit, language)} ${i.name}`.trim()),
          recipeInstructions: recipe.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: formatMeasurementText(s.instruction || s.text, displayMeasurementUnit, language, servingScale) })),
        }}
      />
      <header className="flex flex-col gap-5 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-2 text-sm font-bold text-primary">{text("Generated recipe", "Receta generada")}</p>
          <h1 className="min-w-0 break-words text-4xl leading-[1.02] sm:text-6xl">{recipe.title}</h1>
        </div>
        <div className="flex w-full flex-wrap justify-center gap-2 sm:w-auto sm:justify-end sm:shrink-0">
          <PdfExportButton recipe={recipe} advanced={true} />
          <Button variant="outline" onClick={handleShoppingList}>
            <ShoppingBasket className="mr-2 h-4 w-4" />
            {text("Generate shopping list", "Generar lista de la compra")}
          </Button>
          <Button variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {text("Save", "Guardar")}
          </Button>
        </div>
      </header>

      {/* Hero image of the plated dish */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <input
          ref={coverInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => void handleCoverUpload(event.target.files?.[0])}
        />
        {(recipe.coverImageUrl ?? recipe.imageUrl) && !imageLoadFailed ? (
          <img
            src={recipe.coverImageUrl ?? recipe.imageUrl}
            alt={recipe.title}
            className="h-48 w-full object-cover sm:h-80 animate-fade-in"
            onError={() => setImageLoadFailed(true)}
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center bg-secondary/70 sm:h-80">
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <div className="flex items-center gap-2">
              {genImg ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
              <span>{genImg ? text("Generating dish image...", "Generando imagen del plato…") : isTutorialRecipe ? text("Images are unavailable in the tutorial", "Las imágenes no están disponibles en el tutorial") : text("Image unavailable", "Imagen no disponible")}</span>
              </div>
              {isTutorialRecipe ? (
                <p className="max-w-md px-6 text-center text-sm leading-6">
                  {text("This recipe is loaded from cache and does not call AI. Your own recipes can generate dish images.", "Esta receta se recupera desde cache y no llama a la IA. Cuando generes tus propias recetas, podrás crear imágenes del plato.")}
                </p>
              ) : null}
              {!genImg && !isTutorialRecipe && (
                <Button type="button" variant="outline" size="sm" onClick={handleGenerateImage}>
                  <ImageIcon className="mr-2 h-4 w-4" />
                  {text("Generate image", "Generar imagen")}
                </Button>
              )}
            </div>
          </div>
        )}
        <div className="absolute bottom-4 right-4">
          <Button type="button" variant="secondary" onClick={() => coverInputRef.current?.click()} disabled={savingCover}>
            {savingCover ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            {text("Set cover", "Usar como portada")}
          </Button>
        </div>
      </div>

      <SectionCard><RecipeDetails /></SectionCard>
      <RecipeVideoCard recipe={recipe} disabled={isTutorialRecipe} />

      {(hasBeginnerGuide || hasBudget || hasStudentShopping) ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {hasBeginnerGuide && recipe.beginnerGuide ? (
            <SectionCard title={text("Beginner mode", "Modo nivel cero")} icon={<BookOpen className="h-5 w-5" />}>
              <div className="space-y-4 text-sm">
                <p className="font-semibold text-primary">{recipe.beginnerGuide.level || text("Beginner", "Nivel cero")}</p>
                {recipe.beginnerGuide.techniques.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">{text("Basic techniques", "Técnicas básicas")}</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {recipe.beginnerGuide.techniques.map((item, index) => <li key={index}>- {item}</li>)}
                    </ul>
                  </div>
                ) : null}
                {recipe.beginnerGuide.safetyWarnings.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">{text("Watch out for this", "Ojo con esto")}</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {recipe.beginnerGuide.safetyWarnings.map((item, index) => <li key={index}>- {item}</li>)}
                    </ul>
                  </div>
                ) : null}
              </div>
            </SectionCard>
          ) : null}

          {hasBudget && recipe.budget ? (
            <SectionCard title={text("Budget", "Presupuesto")} icon={<Euro className="h-5 w-5" />}>
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div className="border-y border-border py-3">
                    <p className="text-muted-foreground">{text("Approx. total", "Total aprox.")}</p>
                    <p className="text-2xl font-semibold">{recipe.budget.estimatedTotalEuros.toFixed(2)} EUR</p>
                  </div>
                  <div className="border-y border-border py-3">
                    <p className="text-muted-foreground">{text("Per serving", "Por ración")}</p>
                    <p className="text-2xl font-semibold">{recipe.budget.estimatedPerServingEuros.toFixed(2)} EUR</p>
                  </div>
                </div>
                {recipe.budget.savingTips.length > 0 ? (
                  <ul className="space-y-1 text-muted-foreground">
                    {recipe.budget.savingTips.map((item, index) => <li key={index}>- {item}</li>)}
                  </ul>
                ) : null}
              </div>
            </SectionCard>
          ) : null}

          {hasStudentShopping && recipe.studentShopping ? (
            <SectionCard title={text("Shopping needed", "Compras necesarias")} icon={<ShoppingBasket className="h-5 w-5" />}>
              <div className="space-y-3 text-sm">
                {recipe.studentShopping.buyOnlyIfMissing.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">{text("Buy only if missing", "Compra solo si falta")}</p>
                    <p className="text-muted-foreground">{recipe.studentShopping.buyOnlyIfMissing.join(", ")}</p>
                  </div>
                ) : null}
                {recipe.studentShopping.pantryBasics.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">{text("Useful pantry basics", "Básicos que conviene tener")}</p>
                    <p className="text-muted-foreground">{recipe.studentShopping.pantryBasics.join(", ")}</p>
                  </div>
                ) : null}
                {recipe.studentShopping.cheapSwaps.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">{text("Affordable swaps", "Cambios baratos")}</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {recipe.studentShopping.cheapSwaps.map((item, index) => <li key={index}>- {item}</li>)}
                    </ul>
                  </div>
                ) : null}
              </div>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      {recipe.nutritionAnalysis ? (
        <SectionCard title={text("Nutrition analysis", "Análisis nutricional")} icon={<Sparkles className="h-5 w-5" />}>
          <NutritionAnalysis />
        </SectionCard>
      ) : null}

      {/* Big prominent Cook button */}
      <div className="flex justify-center">
        <PremiumButton
          onClick={() => {
            if (recipe.steps.length === 0) {
              toast.info(genFull ? text("Completing the recipe...", "Completando la receta…") : text("This recipe has no steps yet.", "La receta aún no tiene pasos."));
              return;
            }
            navigate("/cook");
          }}
          disabled={genFull}
          className="h-14 w-full max-w-[360px] rounded-2xl text-base font-extrabold shadow-elegant transition-transform hover:scale-[1.01] sm:h-16 sm:text-lg"
        >
          {genFull ? (
            <><Loader2 className="mr-3 h-5 w-5 animate-spin" /> {text("Preparing steps...", "Preparando pasos…")}</>
          ) : (
            <><ChefHat className="mr-3 h-5 w-5 sm:h-6 sm:w-6" /> {text("Start cooking", "Empezar a cocinar")}</>
          )}
        </PremiumButton>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title={text("Ingredients", "Ingredientes")} icon={<Utensils className="h-5 w-5" />}>
          <div className="mb-4"><ServingAdjuster /></div>
          <div className="mb-5 rounded-2xl border border-border/70 bg-background/60 p-4">
            <MeasurementUnitSelector
              idPrefix="recipe-display-measurement"
              value={displayMeasurementUnit}
              onChange={setMeasurementUnit}
            />
          </div>
          <IngredientEditor />
        </SectionCard>
        <SectionCard title={text("Tools", "Utensilios")}>
          <ToolEditor />
        </SectionCard>
      </div>

      <SectionCard title={text("Preparation", "Preparación")}>
        {machineInstructions.length > 0 ? (
          <div className="mb-5">
            <MachineInstructionWidget instructions={machineInstructions} measurementUnit={displayMeasurementUnit} />
          </div>
        ) : null}
        <ol className="space-y-4">
          {recipe.steps.map((s, i) => {
            const stepInstructions = machineInstructions.filter((instruction) => instruction.appliesToStep === i + 1 || instruction.appliesToStep === i);
            const usesThermomix = stepInstructions.some((instruction) => instruction.type === "thermomix")
              || (machineInstructions.length === 0 && stepUsesThermomix(recipe, s));
            const usesDolceGusto = stepInstructions.some((instruction) => instruction.type === "cafetera_universal")
              || (machineInstructions.length === 0 && stepUsesDolceGusto(recipe, s));
            return (
            <li key={i} className="flex gap-4 border-b border-border/80 bg-background/45 py-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-foreground text-sm font-extrabold text-background">{i + 1}</span>
              <div className="flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  {s.title ? <h4 className="font-semibold">{s.title}</h4> : null}
                  {usesThermomix ? <ThermomixStepBadge compact /> : null}
                  {usesDolceGusto ? <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800">{text("Universal coffee maker", "Cafetera universal")}</span> : null}
                </div>
                <p className="leading-7">{formatMeasurementText(s.instruction || s.text, displayMeasurementUnit, language, servingScale)}</p>
                {s.visualCue && <p className="mt-1 text-sm text-muted-foreground">{text("Visual cue", "Señal visual")}: {s.visualCue}</p>}
                {s.visualReference && <p className="mt-1 text-sm text-muted-foreground">{text("Visual reference", "Referencia visual")}: {s.visualReference}</p>}
                {s.beginnerTip && <p className="mt-2 text-sm text-primary">{text("Beginner tip", "Tip nivel cero")}: {s.beginnerTip}</p>}
                {s.commonMistake && <p className="mt-1 text-sm text-destructive">{text("Common mistake", "Error común")}: {s.commonMistake}</p>}
                {s.timerSeconds > 0 && <p className="mt-1 text-sm text-primary">{Math.round(s.timerSeconds / 60)} min</p>}
              </div>
            </li>
            );
          })}
        </ol>
      </SectionCard>

      <SectionCard title={text("My notes", "Mis notas")} icon={<StickyNote className="h-5 w-5" />}>
        <RecipeNotesEditor
          initialNotes={recipe.notes ?? ""}
          saving={savingNotes}
          onSave={handleSaveNotes}
        />
      </SectionCard>

      {(recipe.keyPoints.criticalTechniques.length || recipe.keyPoints.commonMistakes.length || recipe.keyPoints.howToKnowItIsDone.length) ? (
        <SectionCard title={text("Key points", "Puntos clave")} icon={<Lightbulb className="h-5 w-5" />}>
          <div className="grid gap-4 sm:grid-cols-3">
            {recipe.keyPoints.criticalTechniques.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />{text("Techniques", "Técnicas")}</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">{recipe.keyPoints.criticalTechniques.map((t, i) => <li key={i}>• {t}</li>)}</ul>
              </div>
            )}
            {recipe.keyPoints.commonMistakes.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><AlertTriangle className="h-4 w-4 text-destructive" />{text("Common mistakes", "Errores comunes")}</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">{recipe.keyPoints.commonMistakes.map((t, i) => <li key={i}>• {t}</li>)}</ul>
              </div>
            )}
            {recipe.keyPoints.howToKnowItIsDone.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><CheckCircle2 className="h-4 w-4 text-accent" />{text("It is ready when", "Está listo cuando")}</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">{recipe.keyPoints.howToKnowItIsDone.map((t, i) => <li key={i}>• {t}</li>)}</ul>
              </div>
            )}
          </div>
        </SectionCard>
      ) : null}

      {recipe.variations.length > 0 && (
        <SectionCard title={text("Variations", "Variaciones")}>
          <ul className="space-y-2 text-muted-foreground">
            {recipe.variations.map((v, i) => <li key={i}>• {v}</li>)}
          </ul>
        </SectionCard>
      )}

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title={text("You reached the saved recipe limit", "Has alcanzado el límite de recetas guardadas")}
        description={text(`Free users can save up to ${usage.savedLimit} recipes. Go Premium for unlimited saving.`, `Los usuarios gratuitos pueden guardar hasta ${usage.savedLimit} recetas. Hazte Premium para guardar sin límites.`)}
      />
    </div>
  );
}
