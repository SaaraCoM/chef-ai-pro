import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { ChefHat, Save, Loader2, Lightbulb, AlertTriangle, CheckCircle2, Sparkles, Utensils, ImageIcon, ShoppingBasket, Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { PdfExportButton } from "@/features/pdf-export/PdfExportButton";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { useUsageLimits, useInvalidateUsage } from "@/features/freemium/useUsageLimits";
import { recipeImageService } from "@/services/recipeImageService";
import { Seo } from "@/components/Seo";
import { geminiRecipeAIService } from "@/services/geminiRecipeAIService";
import { shoppingListService } from "@/services/shoppingListService";
import { RecipeAdjustChat } from "./RecipeAdjustChat";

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
        toast.success("Imagen generada");
      } else {
        toast.error("No se pudo generar la imagen");
      }
    } finally {
      setGenImg(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!recipe || !user) return;
    const next = recipe.isFavorite !== true;
    const updated = { ...recipe, isFavorite: next };
    patch({ isFavorite: next });
    if (recipe.id) {
      try {
        await recipeRepository.save(user.uid, updated);
        invalidateSavedRecipes();
        toast.success(next ? "Añadida a favoritos" : "Quitada de favoritos");
      } catch {
        patch({ isFavorite: !next });
        toast.error("No se pudo actualizar favoritos");
      }
    } else {
      toast.success(next ? "Marcada como favorita (guarda la receta para conservarlo)" : "Quitada de favoritos");
    }
  };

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
          recipeInstructions: recipe.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, text: s.text })),
        }}
      />
      <header className="mb-2 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
        <h1 className="min-w-0 break-words text-2xl sm:text-4xl">{recipe.title}</h1>
        <div className="flex w-full flex-wrap justify-center gap-2 sm:w-auto sm:justify-end sm:shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={handleToggleFavorite}
            aria-pressed={recipe.isFavorite === true}
            className={recipe.isFavorite ? "border-primary/40 text-primary" : ""}
          >
            <Heart className={`mr-2 h-4 w-4 ${recipe.isFavorite ? "fill-current" : ""}`} />
            {recipe.isFavorite ? "Favorita" : "Favorito"}
          </Button>
          <RecipeAdjustChat recipe={recipe} onRecipeApplied={() => invalidateSavedRecipes()} />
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
      <div className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-elegant">
        {recipe.imageUrl && !imageLoadFailed ? (
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            className="h-48 w-full object-cover sm:h-80 animate-fade-in"
            onError={() => setImageLoadFailed(true)}
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center bg-gradient-to-br from-primary/5 via-accent/5 to-primary/10 sm:h-80">
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <div className="flex items-center gap-2">
              {genImg ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
              <span>{genImg ? "Generando imagen del plato…" : "Imagen no disponible"}</span>
              </div>
              {!genImg && (
                <Button type="button" variant="outline" size="sm" onClick={handleGenerateImage}>
                  <ImageIcon className="mr-2 h-4 w-4" />
                  Generar imagen
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <SectionCard><RecipeDetails /></SectionCard>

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
          className="h-14 w-full max-w-[320px] text-base shadow-elegant hover:scale-[1.02] transition-transform animate-fade-in sm:h-16 sm:text-lg"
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
          {recipe.steps.map((s, i) => (
            <li key={i} className="flex gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full gradient-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
              <div className="flex-1">
                <p>{s.text}</p>
                {s.visualCue && <p className="mt-1 text-sm text-muted-foreground">👁 {s.visualCue}</p>}
                {s.timerSeconds > 0 && <p className="mt-1 text-sm text-primary">⏱ {Math.round(s.timerSeconds / 60)} min</p>}
              </div>
            </li>
          ))}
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

      <RecipeAdjustChat recipe={recipe} floating onRecipeApplied={() => invalidateSavedRecipes()} />

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title="Has alcanzado el límite de recetas guardadas"
        description={`Los usuarios gratuitos pueden guardar hasta ${usage.savedLimit} recetas. Hazte Premium para guardar sin límites.`}
      />
    </div>
  );
}
