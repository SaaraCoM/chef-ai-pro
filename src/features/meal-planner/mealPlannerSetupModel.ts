import type { Recipe } from "@/models/recipe";
import type { MealPlanData, MealSlotKey } from "@/services/mealPlanService";

export const PLANNER_SETUP_VERSION = 1;

export interface PlannerSetupDraft {
  version: number;
  store: string;
  budget: number;
  goal: string;
  avoidedIngredients: string[];
  availableIngredients: string[];
  people: number;
  meals: MealSlotKey[];
  appliances: string[];
}

export const defaultPlannerSetup = (): PlannerSetupDraft => ({
  version: PLANNER_SETUP_VERSION,
  store: "",
  budget: 50,
  goal: "Fácil y rápido",
  avoidedIngredients: [],
  availableIngredients: [],
  people: 2,
  meals: ["lunch", "dinner"],
  appliances: ["Sartén", "Horno"],
});

export function plannerSetupKey(uid: string) {
  return `notcooked-planner-setup-v${PLANNER_SETUP_VERSION}:${uid}`;
}

export function buildPlanFromRecipes(weekStart: string, setup: PlannerSetupDraft, recipes: Recipe[]): MealPlanData {
  const usableRecipes = recipes.filter((recipe): recipe is Recipe & { id: string } => Boolean(recipe.id));
  const days: MealPlanData["days"] = {};
  if (usableRecipes.length === 0) return { days };
  let recipeIndex = 0;
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const date = new Date(`${weekStart}T00:00:00`);
    date.setDate(date.getDate() + dayIndex);
    const iso = date.toISOString().slice(0, 10);
    days[iso] = {};
    for (const slot of setup.meals) {
      const recipe = usableRecipes[recipeIndex % usableRecipes.length];
      days[iso][slot] = { recipeId: recipe.id, title: recipe.title, source: "generated" };
      recipeIndex += 1;
    }
  }
  return { days };
}
