import { create } from "zustand";
import type { Recipe } from "@/models/recipe";
import type { Ingredient } from "@/models/ingredient";
import { recipeTimingService } from "@/services/recipeTimingService";
import type { MeasurementUnit } from "@/models/measurementUnit";
import { inferMeasurementUnit } from "@/services/recipeMeasurementService";

export const GENERATED_RECIPE_SESSION_KEY = "notcooked-current-generated-recipe";

function roundQty(q: number): number {
  if (q >= 100) return Math.round(q);
  if (q >= 10) return Math.round(q * 10) / 10;
  return Math.round(q * 100) / 100;
}

function persist(recipe: Recipe): Recipe {
  sessionStorage.setItem(GENERATED_RECIPE_SESSION_KEY, JSON.stringify(recipe));
  return recipe;
}

interface RecipeState {
  current: Recipe | null;
  setRecipe: (r: Recipe | null) => void;
  patch: (p: Partial<Recipe>) => void;
  setServings: (n: number) => void;
  setMeasurementUnit: (unit: MeasurementUnit) => void;
  removeIngredient: (idx: number) => void;
  substituteIngredient: (idx: number, substitution: string) => void;
  removeTool: (idx: number) => void;
}

export const useRecipeStore = create<RecipeState>((set, get) => ({
  current: null,
  setRecipe: (r) => {
    if (!r) {
      sessionStorage.removeItem(GENERATED_RECIPE_SESSION_KEY);
      return set({ current: null });
    }
    const baseServings = r.baseServings ?? r.servings;
    const ingredients = r.ingredients.map((i) => ({
      ...i,
      baseQuantity: i.baseQuantity ?? i.quantity,
    }));
    const steps = r.steps.map((step, index) => {
      const instruction = step.instruction || step.text;
      return {
        ...step,
        title: step.title || `Paso ${index + 1}`,
        instruction,
        text: step.text || instruction,
      };
    });
    const normalized = recipeTimingService.normalizeRecipe({
      ...r,
      baseServings,
      displayMeasurementUnit: r.displayMeasurementUnit ?? inferMeasurementUnit(ingredients),
      ingredients,
      steps,
    });
    persist(normalized);
    set({ current: normalized });
  },
  patch: (p) => set((s) => (s.current ? { current: persist({ ...s.current, ...p }) } : s)),
  setServings: (n) => {
    const r = get().current;
    if (!r) return;
    const servings = Math.max(1, Math.min(20, n));
    const base = r.baseServings ?? r.servings;
    const newIngredients: Ingredient[] = r.ingredients.map((i) => ({
      ...i,
      quantity: i.baseQuantity != null ? roundQty((i.baseQuantity * servings) / base) : i.quantity,
    }));
    set({ current: persist({ ...r, servings, ingredients: newIngredients }) });
  },
  setMeasurementUnit: (displayMeasurementUnit) => {
    const r = get().current;
    if (r) set({ current: persist({ ...r, displayMeasurementUnit }) });
  },
  removeIngredient: (idx) => {
    const r = get().current;
    if (!r) return;
    set({ current: persist({ ...r, ingredients: r.ingredients.filter((_, i) => i !== idx) }) });
  },
  substituteIngredient: (idx, substitution) => {
    const r = get().current;
    if (!r) return;
    const ingredients = [...r.ingredients];
    const original = ingredients[idx];
    if (!original) return;
    const remaining = (original.substitutions ?? []).filter((s) => s !== substitution);
    ingredients[idx] = {
      ...original,
      name: substitution,
      substitutions: [original.name, ...remaining],
    };
    set({ current: persist({ ...r, ingredients }) });
  },
  removeTool: (idx) => {
    const r = get().current;
    if (!r) return;
    set({ current: persist({ ...r, tools: r.tools.filter((_, i) => i !== idx) }) });
  },
}));
