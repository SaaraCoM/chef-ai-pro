import { Clock, Euro, Flame, Gauge } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useRecipeStore } from "./recipeStore";
import { useTranslation } from "@/i18n/LanguageProvider";

export function RecipeDetails() {
  const recipe = useRecipeStore((s) => s.current);
  const { text } = useTranslation();
  if (!recipe) return null;
  const kcal = recipe.nutritionAnalysis?.perServing.kcal ?? recipe.kcal;

  return (
    <div className="space-y-4 text-center sm:text-left">
      {recipe.summary.whatItIs && (
        <p className="text-lg text-muted-foreground">{recipe.summary.whatItIs}</p>
      )}
      <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
        <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
          <Gauge className="h-3.5 w-3.5" /> {recipe.summary.difficulty || text("Easy", "Fácil")}
        </Badge>
        <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
          <Clock className="h-3.5 w-3.5" /> {recipe.summary.estimatedTimeMinutes} min
        </Badge>
        <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
          <Flame className="h-3.5 w-3.5" /> {kcal} kcal
        </Badge>
        {recipe.budget?.estimatedPerServingEuros ? (
          <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
            <Euro className="h-3.5 w-3.5" /> {recipe.budget.estimatedPerServingEuros.toFixed(2)} / {text("serving", "ración")}
          </Badge>
        ) : null}
      </div>
      {recipe.assumptions?.length ? (
        <div className="rounded-2xl border border-border/60 bg-muted/40 p-4 text-sm">
          <p className="mb-1 font-medium">{text("Notes", "Notas")}:</p>
          <ul className="list-inside list-disc text-muted-foreground">
            {recipe.assumptions.map((a, i) => <li key={i}>{a}</li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
