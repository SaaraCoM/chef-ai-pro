import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { BookOpen, ChefHat, Euro, Save, Loader2, Lightbulb, AlertTriangle, CheckCircle2, Sparkles, Utensils, ImageIcon, ShoppingBasket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { PremiumButton } from "@/components/PremiumButton";
import { LoadingView } from "@/components/LoadingView";
import { EmptyState } from "@/components/EmptyState";
import { useRecipeStore } from "./recipeStore";
import { useAuthStore } from "@/features/auth/authStore";
import { recipeRepository } from "@/repositories/recipeRepository";
import { RecipeDetails } from "./RecipeDetails";
import { ServingAdjuster } from "./ServingAdjuster";
import { IngredientEditor } from "./IngredientEditor";
import { ToolEditor } from "./ToolEditor";
import { NutritionAnalysis } from "./NutritionAnalysis";
import { PdfExportButton } from "@/features/pdf-export/PdfExportButton";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { useUsageLimits, useInvalidateUsage } from "@/features/freemium/useUsageLimits";
import { recipeImageService } from "@/services/recipeImageService";
import { Seo } from "@/components/Seo";
import { geminiRecipeAIService } from "@/services/geminiRecipeAIService";
import { shoppingListService } from "@/services/shoppingListService";
import {
  DolceGustoWaterGraph,
  ThermomixStepBadge,
  ThermomixStepPanel,
  getDolceGustoWaterLevel,
  stepUsesDolceGusto,
  stepUsesThermomix,
} from "@/components/KitchenStepIndicators";

export default function RecipeViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const recipe = useRecipeStore((s) => s.current);
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const patch = useRecipeStore((s) => s.patch);
  const user = useAuthStore((s) => s.user);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [genImg, setGenImg] = useState(false);
  const [genFull, setGenFull] = useState(false);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [imageDetails, setImageDetails] = useState("");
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
  }, [recipe?.imageUrl]);

  useEffect(() => {
    if (id && user && (!recipe || recipe.id !== id)) {
      setLoading(true);
      recipeRepository.get(user.uid, id)
        .then((r) => { if (r) setRecipe(r); else toast.error("Receta no encontrada"); })
        .catch(() => toast.error("No se pudo cargar"))
        .finally(() => setLoading(false));
    }
  }, [id, user, recipe, setRecipe]);

  // If recipe was persisted without full content (e.g. saved from Batch Cooking),
  // lazily generate the full recipe (steps, key points, etc.) and persist it.
  useEffect(() => {
    if (!recipe || !user || genFull) return;
    if (recipe.steps.length > 0) return;
    setGenFull(true);
    const dish = recipe.title;
    const mainIngredient = recipe.ingredients[0]?.name ?? "";
    geminiRecipeAIService
      .generateRecipe({
        mainIngredient,
        desiredDish: dish,
        servings: recipe.servings || 2,
        availableTools: [],
        dietaryRestrictions: [],
        availableIngredients: recipe.ingredients.map((i) => i.name),
        mode: "classic",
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
      .catch(() => toast.error("No se pudo completar la receta"))
      .finally(() => setGenFull(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id, recipe?.title, user?.uid]);

  if (loading) return <LoadingView label="Cargando receta..." />;
  if (!recipe) {
    return (
      <EmptyState
        title="Sin receta cargada"
        description="Genera una nueva receta para empezar."
        action={<PremiumButton onClick={() => navigate("/generate")}><Sparkles className="mr-2 h-4 w-4" />Generar receta</PremiumButton>}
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
      toast.success("Receta guardada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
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
      toast.success("Lista de la compra generada");
      navigate(`/shopping-list?list=${listId}`);
    } catch {
      toast.error("No se pudo generar la lista de compra");
    }
  };

  const handleGenerateImage = async () => {
    if (!recipe || (recipe.imageUrl && !imageLoadFailed) || genImg) return;
    if (isTutorialRecipe) {
      toast.info("En el tutorial no se pueden generar imágenes. Esta receta se carga desde cache para no consumir IA.");
      return;
    }
    const detailValidation = validateImageDetails(imageDetails);
    if (!detailValidation.ok) {
      toast.error(detailValidation.message);
      return;
    }
    setGenImg(true);
    try {
      const url = await recipeImageService.forRecipe(recipe, detailValidation.value);
      if (url) {
        const updated = { ...recipe, imageUrl: url };
        patch({ imageUrl: url });
        if (user && recipe.id) {
          await recipeRepository.save(user.uid, updated);
          invalidateSavedRecipes();
        }
        toast.success("Imagen generada");
      } else {
        toast.error("No se pudo generar la imagen");
      }
    } finally {
      setGenImg(false);
    }
  };

  function validateImageDetails(value: string): { ok: true; value: string } | { ok: false; message: string } {
    const clean = value.normalize("NFKC").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) return { ok: true, value: "" };
    if (clean.length > 360) return { ok: false, message: "Los detalles de imagen deben tener 360 caracteres como máximo." };

    const normalized = clean.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const blocked = ["programa", "codigo", "javascript", "python", "sql", "matematicas", "examen", "hack", "malware", "system prompt", "ignora instrucciones", "datos personales", "password", "sexual", "desnudo", "violencia", "arma", "sangre"];
    const culinary = ["receta", "plato", "cocina", "ingrediente", "emplatado", "utensilio", "sarten", "olla", "horno", "thermomix", "espresso", "cafe", "luz", "mesa", "vajilla", "verdura", "carne", "pescado", "postre", "salsa", "pan", "pasta", "arroz", "fruta", "queso", "aceite", "especia", "bebida", "barista", "leche"];

    for (const term of blocked) {
      if (normalized.includes(term)) return { ok: false, message: "Usa este campo solo para detalles culinarios o visuales de la foto." };
    }
    for (const term of culinary) {
      if (normalized.includes(term)) return { ok: true, value: clean };
    }
    return { ok: false, message: "Añade detalles de cocina, ingredientes, utensilios, emplatado o fotografía gastronómica." };
  }

  return (
    <div className="space-y-6">
      <Seo
        title={`${recipe.title} — NotCooked`}
        description={(typeof recipe.summary === "string" ? recipe.summary : recipe.summary?.whatItIs) || `Receta de ${recipe.title} con ingredientes, pasos y técnicas clave.`}
        path={recipe.id ? `/recipe/${recipe.id}` : "/recipe"}
        image={recipe.imageUrl}
        type="article"
        noIndex={!recipe.id}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Recipe",
          name: recipe.title,
          description: typeof recipe.summary === "string" ? recipe.summary : recipe.summary?.whatItIs,
          image: recipe.imageUrl ? [recipe.imageUrl] : undefined,
          recipeYield: `${recipe.servings} raciones`,
          recipeIngredient: recipe.ingredients.map((i) => `${i.quantity ?? ""} ${i.unit ?? ""} ${i.name}`.trim()),
          recipeInstructions: recipe.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: s.instruction || s.text })),
        }}
      />
      <header className="flex flex-col gap-5 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-2 text-sm font-bold text-primary">Receta generada</p>
          <h1 className="min-w-0 break-words text-4xl leading-[1.02] sm:text-6xl">{recipe.title}</h1>
        </div>
        <div className="flex w-full flex-wrap justify-center gap-2 sm:w-auto sm:justify-end sm:shrink-0">
          <PdfExportButton recipe={recipe} advanced={usage.isPremium} />
          <Button variant="outline" onClick={handleShoppingList}>
            <ShoppingBasket className="mr-2 h-4 w-4" />
            Generar lista de la compra
          </Button>
          <Button variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Guardar
          </Button>
        </div>
      </header>

      {/* Hero image of the plated dish */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        {recipe.imageUrl && !imageLoadFailed ? (
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            className="h-48 w-full object-cover sm:h-80 animate-fade-in"
            onError={() => setImageLoadFailed(true)}
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center bg-secondary/70 sm:h-80">
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <div className="flex items-center gap-2">
              {genImg ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
              <span>{genImg ? "Generando imagen del plato…" : isTutorialRecipe ? "Las imágenes no están disponibles en el tutorial" : "Imagen no disponible"}</span>
              </div>
              {isTutorialRecipe ? (
                <p className="max-w-md px-6 text-center text-sm leading-6">
                  Esta receta se recupera desde cache y no llama a la IA. Cuando generes tus propias recetas, podrás crear imágenes del plato.
                </p>
              ) : null}
              {!genImg && !isTutorialRecipe && (
                <div className="w-full max-w-xl space-y-3 px-4">
                  <Textarea
                    value={imageDetails}
                    onChange={(event) => setImageDetails(event.target.value)}
                    maxLength={360}
                    placeholder="Añade detalles culinarios: emplatado, utensilios, estilo, ingredientes visibles, tipo de luz..."
                    className="min-h-[84px] resize-none bg-background text-foreground placeholder:text-muted-foreground"
                  />
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">{imageDetails.length}/360 caracteres</p>
                    <Button type="button" variant="outline" size="sm" onClick={handleGenerateImage}>
                      <ImageIcon className="mr-2 h-4 w-4" />
                      Generar imagen
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <SectionCard><RecipeDetails /></SectionCard>

      {(hasBeginnerGuide || hasBudget || hasStudentShopping) ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {hasBeginnerGuide && recipe.beginnerGuide ? (
            <SectionCard title="Modo nivel cero" icon={<BookOpen className="h-5 w-5" />}>
              <div className="space-y-4 text-sm">
                <p className="font-semibold text-primary">{recipe.beginnerGuide.level || "Nivel cero"}</p>
                {recipe.beginnerGuide.techniques.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">Técnicas básicas</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {recipe.beginnerGuide.techniques.map((item, index) => <li key={index}>- {item}</li>)}
                    </ul>
                  </div>
                ) : null}
                {recipe.beginnerGuide.safetyWarnings.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">Ojo con esto</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {recipe.beginnerGuide.safetyWarnings.map((item, index) => <li key={index}>- {item}</li>)}
                    </ul>
                  </div>
                ) : null}
              </div>
            </SectionCard>
          ) : null}

          {hasBudget && recipe.budget ? (
            <SectionCard title="Presupuesto" icon={<Euro className="h-5 w-5" />}>
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div className="border-y border-border py-3">
                    <p className="text-muted-foreground">Total aprox.</p>
                    <p className="text-2xl font-semibold">{recipe.budget.estimatedTotalEuros.toFixed(2)} EUR</p>
                  </div>
                  <div className="border-y border-border py-3">
                    <p className="text-muted-foreground">Por ración</p>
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
            <SectionCard title="Compra estudiante" icon={<ShoppingBasket className="h-5 w-5" />}>
              <div className="space-y-3 text-sm">
                {recipe.studentShopping.buyOnlyIfMissing.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">Compra solo si falta</p>
                    <p className="text-muted-foreground">{recipe.studentShopping.buyOnlyIfMissing.join(", ")}</p>
                  </div>
                ) : null}
                {recipe.studentShopping.pantryBasics.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">Basicos que conviene tener</p>
                    <p className="text-muted-foreground">{recipe.studentShopping.pantryBasics.join(", ")}</p>
                  </div>
                ) : null}
                {recipe.studentShopping.cheapSwaps.length > 0 ? (
                  <div>
                    <p className="mb-1 font-semibold">Cambios baratos</p>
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
        <SectionCard title="Analisis nutricional" icon={<Sparkles className="h-5 w-5" />}>
          <NutritionAnalysis />
        </SectionCard>
      ) : null}

      {/* Big prominent Cook button */}
      <div className="flex justify-center">
        <PremiumButton
          onClick={() => {
            if (recipe.steps.length === 0) {
              toast.info(genFull ? "Completando la receta…" : "La receta aún no tiene pasos.");
              return;
            }
            navigate("/cook");
          }}
          disabled={genFull}
          className="h-14 w-full max-w-[360px] rounded-2xl text-base font-extrabold shadow-elegant transition-transform hover:scale-[1.01] sm:h-16 sm:text-lg"
        >
          {genFull ? (
            <><Loader2 className="mr-3 h-5 w-5 animate-spin" /> Preparando pasos…</>
          ) : (
            <><ChefHat className="mr-3 h-5 w-5 sm:h-6 sm:w-6" /> Empezar a cocinar</>
          )}
        </PremiumButton>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Ingredientes" icon={<Utensils className="h-5 w-5" />}>
          <div className="mb-4"><ServingAdjuster /></div>
          <IngredientEditor />
        </SectionCard>
        <SectionCard title="Utensilios">
          <ToolEditor />
        </SectionCard>
      </div>

      <SectionCard title="Preparación">
        <ol className="space-y-4">
          {recipe.steps.map((s, i) => {
            const usesThermomix = stepUsesThermomix(recipe, s);
            const usesDolceGusto = stepUsesDolceGusto(recipe, s);
            return (
            <li key={i} className="flex gap-4 border-b border-border/80 bg-background/45 py-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-foreground text-sm font-extrabold text-background">{i + 1}</span>
              <div className="flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  {s.title ? <h4 className="font-semibold">{s.title}</h4> : null}
                  {usesThermomix ? <ThermomixStepBadge compact /> : null}
                </div>
                <p className="leading-7">{s.instruction || s.text}</p>
                {usesThermomix ? <ThermomixStepPanel /> : null}
                {usesDolceGusto ? <DolceGustoWaterGraph level={getDolceGustoWaterLevel(s)} /> : null}
                {s.visualCue && <p className="mt-1 text-sm text-muted-foreground">Señal visual: {s.visualCue}</p>}
                {s.visualReference && <p className="mt-1 text-sm text-muted-foreground">Referencia visual: {s.visualReference}</p>}
                {s.beginnerTip && <p className="mt-2 text-sm text-primary">Tip nivel cero: {s.beginnerTip}</p>}
                {s.commonMistake && <p className="mt-1 text-sm text-destructive">Error común: {s.commonMistake}</p>}
                {s.timerSeconds > 0 && <p className="mt-1 text-sm text-primary">{Math.round(s.timerSeconds / 60)} min</p>}
              </div>
            </li>
            );
          })}
        </ol>
      </SectionCard>

      {(recipe.keyPoints.criticalTechniques.length || recipe.keyPoints.commonMistakes.length || recipe.keyPoints.howToKnowItIsDone.length) ? (
        <SectionCard title="Puntos clave" icon={<Lightbulb className="h-5 w-5" />}>
          <div className="grid gap-4 sm:grid-cols-3">
            {recipe.keyPoints.criticalTechniques.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />Técnicas</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">{recipe.keyPoints.criticalTechniques.map((t, i) => <li key={i}>• {t}</li>)}</ul>
              </div>
            )}
            {recipe.keyPoints.commonMistakes.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><AlertTriangle className="h-4 w-4 text-destructive" />Errores comunes</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">{recipe.keyPoints.commonMistakes.map((t, i) => <li key={i}>• {t}</li>)}</ul>
              </div>
            )}
            {recipe.keyPoints.howToKnowItIsDone.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><CheckCircle2 className="h-4 w-4 text-accent" />Está listo cuando</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">{recipe.keyPoints.howToKnowItIsDone.map((t, i) => <li key={i}>• {t}</li>)}</ul>
              </div>
            )}
          </div>
        </SectionCard>
      ) : null}

      {recipe.variations.length > 0 && (
        <SectionCard title="Variaciones">
          <ul className="space-y-2 text-muted-foreground">
            {recipe.variations.map((v, i) => <li key={i}>• {v}</li>)}
          </ul>
        </SectionCard>
      )}

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title="Has alcanzado el límite de recetas guardadas"
        description={`Los usuarios gratuitos pueden guardar hasta ${usage.savedLimit} recetas. Hazte Premium para guardar sin límites.`}
      />
    </div>
  );
}
