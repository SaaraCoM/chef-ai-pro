import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRecipeStore } from "./recipeStore";
import { useTranslation } from "@/i18n/LanguageProvider";

export function ToolEditor() {
  const recipe = useRecipeStore((s) => s.current);
  const remove = useRecipeStore((s) => s.removeTool);
  const { text } = useTranslation();
  if (!recipe) return null;

  if (!recipe.tools.length)
    return <p className="text-sm text-muted-foreground">{text("No tools specified.", "Sin utensilios indicados.")}</p>;

  return (
    <ul className="space-y-2">
      {recipe.tools.map((t, idx) => (
        <li
          key={`${t.name}-${idx}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/60 px-4 py-3"
        >
          <div className="min-w-0">
            <p className="font-medium">{t.name}</p>
            {t.alternative && (
              <p className="truncate text-xs text-muted-foreground">{text("Alternative", "Alternativa")}: {t.alternative}</p>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={() => remove(idx)} title={text("Delete", "Eliminar")}>
            <X className="h-4 w-4" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
