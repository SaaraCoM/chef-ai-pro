import { Clock, Flame, Heart, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Recipe } from "@/models/recipe";

export function SavedRecipeCard({
  recipe,
  onOpen,
  onDelete,
  onToggleFavorite,
}: {
  recipe: Recipe;
  onOpen: () => void;
  onDelete: () => void;
  onToggleFavorite?: () => void;
}) {
  const isFavorite = recipe.isFavorite === true;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-elegant">
      {recipe.imageUrl && (
        <button type="button" onClick={onOpen} className="relative block h-40 w-full overflow-hidden bg-secondary/50 text-left">
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <span className="sr-only">Abrir {recipe.title}</span>
        </button>
      )}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <button type="button" onClick={onOpen} className="flex-1 text-left">
          <h3 className="mb-2 line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground">
            {recipe.title}
          </h3>
          {recipe.summary.whatItIs && (
            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              {recipe.summary.whatItIs}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-muted-foreground tabular-nums">
            <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-primary" />{recipe.summary.estimatedTimeMinutes} min</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-primary" />{recipe.servings}</span>
            <span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5 text-primary" />{recipe.kcal} kcal</span>
          </div>
        </button>
        <div className="flex items-center justify-between border-t border-border/60 pt-3">
          {onToggleFavorite ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onToggleFavorite}
              aria-label={isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
              aria-pressed={isFavorite}
              className={cn(
                "min-h-[36px] gap-1.5 px-2.5",
                isFavorite ? "text-primary hover:text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Heart className={cn("h-4 w-4 transition-transform active:scale-90", isFavorite && "fill-current")} />
              <span className="text-xs font-medium">{isFavorite ? "Favorita" : "Favorito"}</span>
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDelete}
            className="min-h-[36px] px-2.5 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />Eliminar
          </Button>
        </div>
      </div>
    </article>
  );
}
