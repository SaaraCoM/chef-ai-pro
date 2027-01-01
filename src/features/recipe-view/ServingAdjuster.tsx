import { useState } from "react";
import { Minus, Plus, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DinersTable3D } from "@/components/three/DinersTable3D";
import { useRecipeStore } from "./recipeStore";

export function ServingAdjuster() {
  const recipe = useRecipeStore((s) => s.current);
  const setServings = useRecipeStore((s) => s.setServings);
  const [show3D, setShow3D] = useState(false);
  if (!recipe) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <Users className="h-5 w-5 text-primary" />
          <span className="font-display text-sm font-bold">Comensales</span>
          <div className="flex items-center gap-2">
            <Button aria-label="Disminuir comensales" variant="outline" size="icon" onClick={() => setServings(recipe.servings - 1)} disabled={recipe.servings <= 1}>
              <Minus className="h-4 w-4" />
            </Button>
            <span className="min-w-[2.5rem] text-center font-display text-xl font-bold tabular-nums">{recipe.servings}</span>
            <Button aria-label="Aumentar comensales" variant="outline" size="icon" onClick={() => setServings(recipe.servings + 1)} disabled={recipe.servings >= 20}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShow3D((v) => !v)}
          className="rounded-xl text-xs font-bold text-primary"
        >
          <Sparkles className="mr-1.5 h-3.5 w-3.5" />
          {show3D ? "Ocultar mesa 3D" : "Elegir en mesa 3D"}
        </Button>
      </div>
      {show3D && (
        <DinersTable3D value={Math.min(10, recipe.servings)} onChange={setServings} max={10} />
      )}
    </div>
  );
}
