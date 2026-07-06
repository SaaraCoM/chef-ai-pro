import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, CalendarDays, Trash2, Plus, ShoppingBasket, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/features/auth/authStore";
import { mealPlanService, type MealPlanData } from "@/services/mealPlanService";
import { recipeRepository } from "@/repositories/recipeRepository";
import type { Recipe } from "@/models/recipe";
import { Seo } from "@/components/Seo";
import { shoppingListService } from "@/services/shoppingListService";
import { useTranslation } from "@/i18n/LanguageProvider";
import { MealPlannerSetup } from "./MealPlannerSetup";
import { plannerSetupKey } from "./mealPlannerSetupModel";

function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export default function MealPlannerPage() {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const navigate = useNavigate();
  const { language, text } = useTranslation();
  const [weekStart, setWeekStart] = useState<string>(mealPlanService.weekStart());
  const [plan, setPlan] = useState<MealPlanData>({ days: {} });
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [latestGeneratedRecipes, setLatestGeneratedRecipes] = useState<Recipe[]>([]);
  const [latestAvailableIngredients, setLatestAvailableIngredients] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);

  useEffect(() => {
    if (!user) return;
    setSetupComplete(localStorage.getItem(`${plannerSetupKey(user.uid)}:complete`) === "true");
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      mealPlanService.getWeek(user.uid, weekStart),
      recipeRepository.list(user.uid),
    ])
      .then(([p, r]) => { setPlan(p); setRecipes(r); })
      .catch(() => toast.error(text("The planner could not be loaded", "No se pudo cargar el planner")))
      .finally(() => setLoading(false));
  }, [text, user, weekStart]);

  const dayList = useMemo(() => {
    const days = language === "es"
      ? ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
      : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    return days.map((label, index) => ({ label, iso: addDays(weekStart, index) }));
  }, [language, weekStart]);
  const slots = language === "es"
    ? [{ key: "breakfast" as const, label: "Desayuno" }, { key: "lunch" as const, label: "Comida" }, { key: "dinner" as const, label: "Cena" }, { key: "snack" as const, label: "Snack" }]
    : [{ key: "breakfast" as const, label: "Breakfast" }, { key: "lunch" as const, label: "Lunch" }, { key: "dinner" as const, label: "Dinner" }, { key: "snack" as const, label: "Snack" }];

  const setSlot = (iso: string, slot: "breakfast" | "lunch" | "dinner" | "snack", recipeId: string | null) => {
    setPlan((prev) => {
      const current = prev.days[iso] ?? {};
      const next = { ...current };
      if (!recipeId) {
        delete next[slot];
      } else {
        const recipe = recipes.find((r) => r.id === recipeId);
        if (!recipe?.id) return prev;
        next[slot] = { recipeId: recipe.id, title: recipe.title, source: "manual" };
      }
      return { ...prev, days: { ...prev.days, [iso]: next } };
    });
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await mealPlanService.upsertWeek(user.uid, weekStart, plan);
      toast.success(text("Planner saved", "Planner guardado"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : text("Could not save", "Error al guardar"));
    } finally { setSaving(false); }
  };

  const generateWeeklyShoppingList = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await mealPlanService.upsertWeek(user.uid, weekStart, plan);
      const id = await shoppingListService.createFromWeek(user.uid, weekStart);
      toast.success(text("Shopping list generated from your weekly plan.", "Lista de la compra generada a partir de tu plan semanal."));
      navigate(`/shopping-list?list=${id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : text("The weekly list could not be generated", "No se pudo generar la lista semanal"));
    } finally {
      setSaving(false);
    }
  };

  const completeSetup = async (generatedPlan: MealPlanData, generatedRecipes: Recipe[], availableIngredients: string[]) => {
    setPlan(generatedPlan);
    setRecipes((current) => [...generatedRecipes, ...current]);
    setLatestGeneratedRecipes(generatedRecipes);
    setLatestAvailableIngredients(availableIngredients);
    setSetupComplete(true);
    if (!user) return;
    try {
      await mealPlanService.upsertWeek(user.uid, weekStart, generatedPlan);
      toast.success(text("Your meal plan is ready", "Tu Meal Plan está listo"));
    } catch {
      toast.error(text("The plan is ready locally, but could not be saved", "El plan está listo localmente, pero no se pudo guardar"));
    }
  };

  if (user && !loading && !setupComplete) {
    return (
      <div>
        <Seo title="Meal Planner setup — NotCooked" description={text("Create a weekly plan guided step by step.", "Crea un plan semanal guiado paso a paso.")} path="/planner" noIndex />
        <MealPlannerSetup
          uid={user.uid}
          weekStart={weekStart}
          initialBudget={profile?.preferences.weeklyBudgetEuros ?? 50}
          language={language}
          onComplete={completeSetup}
        />
      </div>
    );
  }

  return (
    <div>
      <Seo title="Meal planner — NotCooked" description={text("Plan your week with saved recipes in a simple calendar.", "Planifica la semana con tus recetas guardadas: organiza comidas y cenas en un calendario.")} path="/planner" noIndex />
      <PageHeader
        title={text("Weekly meal planner", "Meal planner semanal")}
        subtitle={text("Organize your week with your saved recipes.", "Organiza tus comidas de la semana con tus recetas guardadas.")}
        actions={
          <>
            <Button variant="outline" onClick={() => setWeekStart(addDays(weekStart, -7))}>← {text("Previous week", "Semana anterior")}</Button>
            <Button variant="outline" onClick={() => setWeekStart(addDays(weekStart, 7))}>{text("Next week", "Semana siguiente")} →</Button>
            <Button variant="outline" onClick={() => setSetupComplete(false)}>{text("Configure plan", "Configurar plan")}</Button>
            <Button onClick={save} disabled={saving || loading} className="bg-primary text-primary-foreground hover:bg-primary/90">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              {text("Save", "Guardar")}
            </Button>
            <Button variant="outline" onClick={generateWeeklyShoppingList} disabled={saving || loading}>
              <ShoppingBasket className="mr-2 h-4 w-4" />
              {text("Generate weekly list", "Generar lista semanal")}
            </Button>
          </>
        }
      />

      {latestGeneratedRecipes.length > 0 ? (
        <SectionCard title={text("Your new AI recipes", "Tus nuevas recetas creadas por IA")} icon={<Sparkles className="h-5 w-5" />}>
          <p className="mb-4 text-sm text-muted-foreground">
            {text("They are saved in your account and already distributed across the week.", "Están guardadas en tu cuenta y ya distribuidas durante la semana.")}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {latestGeneratedRecipes.map((recipe) => (
              <button
                key={recipe.id ?? recipe.title}
                type="button"
                onClick={() => recipe.id && navigate(`/recipe/${recipe.id}`)}
                className="action-tile rounded-2xl p-4 text-left"
              >
                <span className="block font-bold">{recipe.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{text("Open full recipe", "Abrir receta completa")}</span>
              </button>
            ))}
          </div>
          {latestAvailableIngredients.length > 0 ? (
            <div className="mt-5 rounded-2xl border border-accent/25 bg-accent/10 p-4">
              <p className="font-bold">{text("Ingredients we are using", "Ingredientes que vamos a aprovechar")}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {latestAvailableIngredients.map((ingredient) => {
                  const normalized = ingredient.toLocaleLowerCase("es");
                  const matchingRecipes = latestGeneratedRecipes.filter((recipe) => recipe.ingredients.some((item) => item.name.toLocaleLowerCase("es").includes(normalized) || normalized.includes(item.name.toLocaleLowerCase("es"))));
                  return (
                    <div key={ingredient} className="rounded-xl bg-card p-3">
                      <p className="font-semibold">{ingredient}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {matchingRecipes.length > 0 ? matchingRecipes.map((recipe) => recipe.title).join(", ") : text("Available as a priority ingredient", "Disponible como ingrediente prioritario")}
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{text(`Estimated savings ≈ €${(latestAvailableIngredients.length * 1.25).toFixed(2)} · estimated waste avoided ≈ ${latestAvailableIngredients.length * 180} g`, `Ahorro estimado ≈ ${(latestAvailableIngredients.length * 1.25).toFixed(2)} € · desperdicio evitado estimado ≈ ${latestAvailableIngredients.length * 180} g`)}</p>
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      <SectionCard title={`${text("Week of", "Semana del")} ${weekStart}`} icon={<CalendarDays className="h-5 w-5" />}>
        {loading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> {text("Loading…", "Cargando…")}
          </div>
        ) : recipes.length === 0 ? (
          <p className="text-muted-foreground">
            {text("You do not have saved recipes yet. Save recipes first to add them to the planner.", "Aún no tienes recetas guardadas. Guarda recetas primero para poder añadirlas al planner.")}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dayList.map((d) => (
              <div key={d.iso} className="border-y border-border/80 bg-background/45 py-4 animate-fade-in sm:border sm:p-4">
                <div className="mb-4 flex items-center justify-between border-b border-border/80 pb-3">
                  <p className="font-semibold">{d.label}</p>
                  <p className="text-xs text-muted-foreground">{d.iso}</p>
                </div>
                {slots.map((s) => {
                  const value = plan.days[d.iso]?.[s.key]?.recipeId ?? "";
                  return (
                    <div key={s.key} className="mb-3">
                      <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">{s.label}</p>
                      <div className="flex items-center gap-2">
                        <Select value={value || undefined} onValueChange={(v) => setSlot(d.iso, s.key, v)}>
                          <SelectTrigger className="flex-1"><SelectValue placeholder={text("Choose a recipe…", "Elige una receta…")} /></SelectTrigger>
                          <SelectContent>
                            {recipes.filter((r) => r.id).map((r) => (
                              <SelectItem key={r.id!} value={r.id!}>{r.title}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {value && (
                          <Button variant="ghost" size="icon" onClick={() => setSlot(d.iso, s.key, null)} aria-label={text("Remove", "Quitar")}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
