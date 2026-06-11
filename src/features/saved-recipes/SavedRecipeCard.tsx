import { Clock, Flame, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Recipe } from "@/models/recipe";

export function SavedRecipeCard({ recipe, onOpen, onDelete }: { recipe: Recipe; onOpen: () => void; onDelete: () => void; }) {
  return (
    <div className="glass motion-surface group flex flex-col gap-3 rounded-3xl p-5">
      <button onClick={onOpen} className="motion-press flex-1 rounded-2xl text-left">
        <h3 className="mb-2 line-clamp-2 text-lg">{recipe.title}</h3>
        {recipe.summary.whatItIs && <p className="line-clamp-2 text-sm text-muted-foreground">{recipe.summary.whatItIs}</p>}
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{recipe.summary.estimatedTimeMinutes}min</span>
          <span className="flex items-center gap-1"><Users className="h-3 w-3" />{recipe.servings}</span>
          <span className="flex items-center gap-1"><Flame className="h-3 w-3" />{recipe.kcal}kcal</span>
        </div>
      </button>
      <Button variant="ghost" size="sm" onClick={onDelete} className="self-end text-destructive hover:text-destructive">
        <Trash2 className="mr-1 h-3.5 w-3.5" />Eliminar
      </Button>
    </div>
  );
}
