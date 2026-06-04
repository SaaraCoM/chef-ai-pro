import { Minus, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRecipeStore } from "./recipeStore";

export function ServingAdjuster() {
  const recipe = useRecipeStore((s) => s.current);
  const setServings = useRecipeStore((s) => s.setServings);
  if (!recipe) return null;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <Users className="h-5 w-5 text-primary" />
      <span className="text-sm font-medium">Raciones</span>
      <div className="ml-2 flex items-center gap-2">
        <Button aria-label="Disminuir raciones" variant="outline" size="icon" onClick={() => setServings(recipe.servings - 1)} disabled={recipe.servings <= 1}>
          <Minus className="h-4 w-4" />
        </Button>
        <span className="min-w-[2.5rem] text-center text-xl font-semibold tabular-nums">{recipe.servings}</span>
        <Button aria-label="Aumentar raciones" variant="outline" size="icon" onClick={() => setServings(recipe.servings + 1)} disabled={recipe.servings >= 20}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}