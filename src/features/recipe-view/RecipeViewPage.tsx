import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChefHat, Save, Loader2, Lightbulb, AlertTriangle, CheckCircle2, Sparkles, Utensils } from "lucide-react";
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

export default function RecipeViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const recipe = useRecipeStore((s) => s.current);
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const user = useAuthStore((s) => s.user);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const [premiumOpen, setPremiumOpen] = useState(false);

  useEffect(() => {
    if (id && user && (!recipe || recipe.id !== id)) {
      setLoading(true);
      recipeRepository.get(user.uid, id)
        .then((r) => { if (r) setRecipe(r); else toast.error("Receta no encontrada"); })
        .catch(() => toast.error("No se pudo cargar"))
        .finally(() => setLoading(false));
    }
  }, [id, user, recipe, setRecipe]);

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
      toast.success("Receta guardada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title=""
        actions={
          <>
            <PdfExportButton recipe={recipe} />
            <Button variant="outline" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Guardar
            </Button>
            <PremiumButton onClick={() => navigate("/cook")}>
              <ChefHat className="mr-2 h-4 w-4" /> Cocinar
            </PremiumButton>
          </>
        }
      />

      <SectionCard><RecipeDetails /></SectionCard>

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

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title="Has alcanzado el límite de recetas guardadas"
        description={`Los usuarios gratuitos pueden guardar hasta ${usage.savedLimit} recetas. Hazte Premium para guardar sin límites.`}
      />
    </div>
  );
}