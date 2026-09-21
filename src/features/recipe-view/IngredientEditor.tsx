import { X, Replace } from "lucide-react";
import { IngredientPictogram } from "./IngredientPictogram";
import { Button } from "@/components/ui/button";
import { useRecipeStore } from "./recipeStore";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/i18n/LanguageProvider";
import { formatIngredientMeasurement, inferMeasurementUnit } from "@/services/recipeMeasurementService";

export function IngredientEditor() {
  const recipe = useRecipeStore((s) => s.current);
  const remove = useRecipeStore((s) => s.removeIngredient);
  const substitute = useRecipeStore((s) => s.substituteIngredient);
  const { text, language } = useTranslation();
  if (!recipe) return null;

  if (!recipe.ingredients.length)
    return <p className="text-sm text-muted-foreground">{text("No ingredients.", "Sin ingredientes.")}</p>;

  return (
    <ul className="space-y-2">
      {recipe.ingredients.map((ing, idx) => (
        <li
          key={`${ing.name}-${idx}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/60 px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-medium">{ing.name}</span>
              <span className="text-sm text-muted-foreground">
                {formatIngredientMeasurement(ing, recipe.displayMeasurementUnit ?? inferMeasurementUnit(recipe.ingredients), language)}
              </span>
            </div>
            <IngredientPictogram name={ing.name} />
            {ing.substitutions?.length ? (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {text("Substitutions", "Sustituciones")}: {ing.substitutions.join(", ")}
              </p>
            ) : null}
            {ing.budgetSubstitutions?.length ? (
              <p className="mt-0.5 text-xs text-primary">
                {text("Budget option", "Barato")}: {ing.budgetSubstitutions.join(", ")}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {ing.substitutions && ing.substitutions.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" title={text("Substitute", "Sustituir")}>
                    <Replace className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {ing.substitutions.map((s) => (
                    <DropdownMenuItem key={s} onClick={() => substitute(idx, s)}>
                      {s}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button variant="ghost" size="icon" onClick={() => remove(idx)} title={text("Delete", "Eliminar")}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
