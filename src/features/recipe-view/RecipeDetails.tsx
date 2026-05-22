import { Clock, Flame, Gauge } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useRecipeStore } from "./recipeStore";

export function RecipeDetails() {
  const recipe = useRecipeStore((s) => s.current);
  if (!recipe) return null;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl text-gradient">{recipe.title}</h1>
      {recipe.summary.whatItIs && (
        <p className="text-lg text-muted-foreground">{recipe.summary.whatItIs}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
          <Gauge className="h-3.5 w-3.5" /> {recipe.summary.difficulty || "Fácil"}
        </Badge>
        <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
          <Clock className="h-3.5 w-3.5" /> {recipe.summary.estimatedTimeMinutes} min
        </Badge>
        <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
          <Flame className="h-3.5 w-3.5" /> {recipe.kcal} kcal
        </Badge>
      </div>
      {recipe.assumptions?.length ? (
        <div className="rounded-2xl border border-border/60 bg-muted/40 p-4 text-sm">
          <p className="mb-1 font-medium">Notas:</p>
          <ul className="list-inside list-disc text-muted-foreground">
            {recipe.assumptions.map((a, i) => <li key={i}>{a}</li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}