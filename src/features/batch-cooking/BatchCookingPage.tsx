import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, ChefHat, Clock3, Crown, ExternalLink, Loader2, PackageCheck, Save, ShoppingBasket, Snowflake, Sparkles, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Seo } from "@/components/Seo";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { useAuthStore } from "@/features/auth/authStore";
import { useTranslation } from "@/i18n/LanguageProvider";
import { batchCookingConfigSchema, type BatchCookingConfig, type BatchCookingPlan, type StoredBatchCookingPlan } from "@/models/batchCooking";
import type { Recipe } from "@/models/recipe";
import { recipeRepository } from "@/repositories/recipeRepository";
import { batchCookingService } from "@/services/batchCookingService";

const MEAL_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;

function csv(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 40);
}

function validUuid(value: string | undefined): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
}

export default function BatchCookingPage() {
  const user = useAuthStore((state) => state.user);
  const isPremium = useAuthStore((state) => state.isPremium);
  const profile = useAuthStore((state) => state.profile);
  const { text } = useTranslation();
  const [config, setConfig] = useState<BatchCookingConfig>(() => batchCookingConfigSchema.parse({
    people: 2,
    dietaryPreferences: profile?.preferences.dietPresets ?? [],
    allergies: profile?.preferences.intolerances ?? [],
    excludedIngredients: [],
    nutritionalGoal: "",
    supermarket: "",
    days: 7,
    mealsPerDay: ["lunch", "dinner"],
    selectedRecipeIds: [],
  }));
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [savedPlans, setSavedPlans] = useState<StoredBatchCookingPlan[]>([]);
  const [plan, setPlan] = useState<BatchCookingPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const requests: Promise<unknown>[] = [recipeRepository.list(user.uid).then(setRecipes)];
    if (isPremium) requests.push(batchCookingService.list().then(setSavedPlans));
    Promise.all(requests).catch(() => toast.error(text("Batch Cooking data could not be loaded.", "No se pudieron cargar los datos de Batch Cooking."))).finally(() => setLoading(false));
  }, [isPremium, text, user]);

  const selectedRecipes = useMemo(() => recipes.filter((recipe) => validUuid(recipe.id) && config.selectedRecipeIds.includes(recipe.id)), [config.selectedRecipeIds, recipes]);

  const update = <K extends keyof BatchCookingConfig>(key: K, value: BatchCookingConfig[K]) => setConfig((current) => ({ ...current, [key]: value }));

  const toggleMeal = (slot: typeof MEAL_SLOTS[number]) => {
    const next = config.mealsPerDay.includes(slot) ? config.mealsPerDay.filter((item) => item !== slot) : [...config.mealsPerDay, slot];
    if (next.length > 0) update("mealsPerDay", next);
  };

  const toggleRecipe = (recipeId: string) => update("selectedRecipeIds", config.selectedRecipeIds.includes(recipeId) ? config.selectedRecipeIds.filter((id) => id !== recipeId) : [...config.selectedRecipeIds, recipeId]);

  const generate = async () => {
    if (!isPremium) { setPremiumOpen(true); return; }
    setGenerating(true);
    setError("");
    try {
      const result = await batchCookingService.generate(batchCookingConfigSchema.parse(config), selectedRecipes);
      setPlan(result);
      toast.success(text("Your Batch Cooking plan is ready.", "Tu plan de Batch Cooking está listo."));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : text("The plan could not be generated.", "No se pudo generar el plan."));
    } finally {
      setGenerating(false);
    }
  };

  const save = async () => {
    if (!isPremium) { setPremiumOpen(true); return; }
    if (!plan) return;
    setSaving(true);
    try {
      const saved = await batchCookingService.save(config, plan);
      setSavedPlans((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      toast.success(text("Plan saved", "Plan guardado"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : text("The plan could not be saved.", "No se pudo guardar el plan."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (stored: StoredBatchCookingPlan) => {
    if (!window.confirm(text(`Delete “${stored.title}”?`, `¿Eliminar “${stored.title}”?`))) return;
    try {
      await batchCookingService.remove(stored.id);
      setSavedPlans((current) => current.filter((item) => item.id !== stored.id));
      toast.success(text("Plan deleted", "Plan eliminado"));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : text("The plan could not be deleted.", "No se pudo eliminar el plan."));
    }
  };

  const mealLabel = (slot: typeof MEAL_SLOTS[number]) => ({ breakfast: text("Breakfast", "Desayuno"), lunch: text("Lunch", "Comida"), dinner: text("Dinner", "Cena"), snack: "Snack" })[slot];

  return (
    <div className="space-y-8 pb-10">
      <Seo title="Batch Cooking - NotCooked" description={text("Generate a weekly cooking plan, storage guide and consolidated shopping list.", "Genera un plan semanal, guía de conservación y lista de compra consolidada.")} path="/batch-cooking" noIndex />

      <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div><p className="mb-2 text-sm font-semibold text-primary">{text("Plan once, cook with calm", "Planifica una vez, cocina con calma")}</p><h1 className="text-4xl font-semibold sm:text-5xl">Batch Cooking</h1><p className="mt-3 max-w-2xl text-muted-foreground">{text("Prepare several meals efficiently and get one clear plan for cooking, storage and shopping.", "Prepara varias comidas con eficiencia y obtén un único plan de cocinado, conservación y compra.")}</p></div>
        <Badge className={isPremium ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground"}><Crown className="mr-1 h-4 w-4" />{isPremium ? text("Premium active", "Premium activo") : text("Premium feature", "Función Premium")}</Badge>
      </header>

      <div className="grid gap-8 xl:grid-cols-[430px_minmax(0,1fr)]">
        <section className="space-y-5 border-y border-border py-6 xl:border xl:p-6" aria-labelledby="batch-config-title">
          <h2 id="batch-config-title" className="text-2xl font-semibold">{text("Plan settings", "Configuración del plan")}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="batch-days">{text("Days", "Días")}</Label><Input id="batch-days" className="mt-2" type="number" min={1} max={14} value={config.days} onChange={(event) => update("days", Math.min(14, Math.max(1, Number(event.target.value) || 7)))} /></div>
            <div><Label htmlFor="batch-people">{text("People", "Personas")}</Label><Input id="batch-people" className="mt-2" type="number" min={1} max={20} value={config.people} onChange={(event) => update("people", Math.min(20, Math.max(1, Number(event.target.value) || 2)))} /></div>
          </div>
          <div><Label htmlFor="batch-diet">{text("Dietary preferences", "Preferencias alimentarias")}</Label><Input id="batch-diet" className="mt-2" value={config.dietaryPreferences.join(", ")} onChange={(event) => update("dietaryPreferences", csv(event.target.value))} placeholder={text("Vegetarian, high protein...", "Vegetariana, alta en proteína...")} /></div>
          <div><Label htmlFor="batch-allergies">{text("Allergies or intolerances", "Alergias o intolerancias")}</Label><Input id="batch-allergies" className="mt-2" value={config.allergies.join(", ")} onChange={(event) => update("allergies", csv(event.target.value))} placeholder={text("Nuts, lactose...", "Frutos secos, lactosa...")} /><p className="mt-2 text-xs text-muted-foreground">{text("NotCooked cannot guarantee absence of traces or cross-contamination.", "NotCooked no puede garantizar ausencia de trazas ni contaminación cruzada.")}</p></div>
          <div><Label htmlFor="batch-excluded">{text("Excluded ingredients", "Ingredientes excluidos")}</Label><Input id="batch-excluded" className="mt-2" value={config.excludedIngredients.join(", ")} onChange={(event) => update("excludedIngredients", csv(event.target.value))} /></div>
          <div><Label htmlFor="batch-goal">{text("Nutritional goal", "Objetivo nutricional")}</Label><Input id="batch-goal" className="mt-2" maxLength={160} value={config.nutritionalGoal} onChange={(event) => update("nutritionalGoal", event.target.value)} placeholder={text("Balanced, high protein...", "Equilibrado, alto en proteína...")} /></div>
          <div><Label htmlFor="batch-supermarket">{text("Preferred supermarket", "Supermercado preferido")}</Label><Input id="batch-supermarket" list="batch-supermarkets" className="mt-2" maxLength={120} value={config.supermarket} onChange={(event) => update("supermarket", event.target.value)} placeholder={text("Any supermarket", "Cualquier supermercado")} /><datalist id="batch-supermarkets"><option value="Mercadona" /><option value="Carrefour" /><option value="Lidl" /><option value="Aldi" /><option value="DIA" /></datalist><p className="mt-2 text-xs text-muted-foreground">{text("We prioritize common ingredients but do not guarantee stock, brands or prices.", "Priorizamos ingredientes habituales, pero no garantizamos stock, marcas ni precios.")}</p></div>

          <fieldset><legend className="text-sm font-semibold">{text("Meals per day", "Comidas diarias")}</legend><div className="mt-3 flex flex-wrap gap-3">{MEAL_SLOTS.map((slot) => <label key={slot} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"><Checkbox checked={config.mealsPerDay.includes(slot)} onCheckedChange={() => toggleMeal(slot)} />{mealLabel(slot)}</label>)}</div></fieldset>

          <fieldset><legend className="text-sm font-semibold">{text("Saved or imported recipes", "Recetas guardadas o importadas")}</legend><div className="mt-3 max-h-60 space-y-2 overflow-auto border-y border-border py-2">{loading ? <div className="space-y-2" aria-label={text("Loading recipes", "Cargando recetas")}><div className="h-10 animate-pulse rounded-xl bg-muted" /><div className="h-10 animate-pulse rounded-xl bg-muted" /></div> : recipes.length === 0 ? <p className="py-3 text-sm text-muted-foreground">{text("Save or import recipes to include them here.", "Guarda o importa recetas para incluirlas aquí.")}</p> : recipes.filter((recipe) => validUuid(recipe.id)).map((recipe) => <label key={recipe.id} className="flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-secondary/70"><Checkbox checked={config.selectedRecipeIds.includes(recipe.id!)} onCheckedChange={() => toggleRecipe(recipe.id!)} /><span className="min-w-0"><span className="block text-sm font-semibold">{recipe.title}</span><span className="flex flex-wrap gap-1 text-xs text-muted-foreground">{recipe.source === "imported" ? text("Imported", "Importada") : text("Saved", "Guardada")}{recipe.importMetadata?.incompleteFields.length ? <Badge variant="outline" className="ml-2">{text("Estimated fields", "Campos estimados")}</Badge> : null}</span></span></label>)}</div></fieldset>

          <Button className="h-12 w-full bg-primary text-primary-foreground shadow-elegant" disabled={generating} onClick={generate}>{generating ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />{text("Generating weekly plan...", "Generando plan semanal...")}</> : <><Sparkles className="mr-2 h-5 w-5" />{text("Generate weekly plan", "Generar plan semanal")}</>}</Button>
          {!isPremium ? <div className="rounded-xl border border-primary/30 bg-primary/5 p-4"><p className="flex items-center gap-2 font-semibold text-primary"><Crown className="h-4 w-4" />{text("Premium feature", "Función Premium")}</p><p className="mt-1 text-sm text-muted-foreground">{text("You can configure the plan, but Premium is required to generate and save it.", "Puedes configurar el plan, pero necesitas Premium para generarlo y guardarlo.")}</p></div> : null}
          {error ? <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p> : null}
        </section>

        <section aria-live="polite" aria-busy={generating}>
          {generating ? <div className="space-y-4"><div className="h-28 animate-pulse rounded-2xl bg-muted" /><div className="grid gap-4 md:grid-cols-3"><div className="h-72 animate-pulse rounded-2xl bg-muted" /><div className="h-72 animate-pulse rounded-2xl bg-muted" /><div className="h-72 animate-pulse rounded-2xl bg-muted" /></div></div> : plan ? <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center"><div><h2 className="text-3xl font-semibold">{plan.title}</h2><p className="mt-1 text-sm text-muted-foreground">{plan.summary}</p></div><Button onClick={save} disabled={saving} className="bg-primary text-primary-foreground">{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}{text("Save plan", "Guardar plan")}</Button></div>

            <section className="border-y border-border py-5"><h3 className="mb-4 flex items-center gap-2 text-xl font-semibold"><CalendarDays className="h-5 w-5 text-primary" />{text("Weekly plan", "Plan semanal")}</h3><div className="flex gap-3 overflow-x-auto pb-2">{plan.days.map((day) => <article key={day.day} className="min-w-48 border-r border-border pr-3 last:border-0"><p className="font-semibold">{day.label}</p><ul className="mt-3 space-y-2">{day.meals.map((meal, index) => <li key={`${meal.slot}-${index}`} className="text-sm"><span className="font-semibold text-primary">{mealLabel(meal.slot)}</span><span className="block">{meal.title}</span>{meal.estimated ? <Badge variant="outline">{text("Estimated", "Estimado")}</Badge> : null}</li>)}</ul></article>)}</div></section>

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="border-y border-border py-5 lg:border lg:p-5"><h3 className="flex items-center gap-2 text-xl font-semibold"><ChefHat className="h-5 w-5 text-primary" />{text("Cooking sessions", "Sesiones de cocinado")}</h3><div className="mt-4 space-y-5">{plan.sessions.map((session, index) => <article key={`${session.title}-${index}`} className="border-b border-border pb-4 last:border-0"><div className="flex justify-between gap-3"><p className="font-semibold">{session.title}</p><span className="flex items-center gap-1 text-sm text-muted-foreground"><Clock3 className="h-4 w-4" />{session.estimatedMinutes} min</span></div><ol className="mt-2 space-y-1 text-sm text-muted-foreground">{session.steps.map((step, stepIndex) => <li key={stepIndex}>{stepIndex + 1}. {step}</li>)}</ol></article>)}</div></section>
              <section className="border-y border-border py-5 lg:border lg:p-5"><h3 className="flex items-center gap-2 text-xl font-semibold"><Snowflake className="h-5 w-5 text-primary" />{text("Storage", "Conservación")}</h3><div className="mt-4 space-y-4">{plan.storage.map((item, index) => <article key={`${item.preparation}-${index}`} className="border-b border-border pb-3 last:border-0"><p className="font-semibold">{item.preparation}</p><p className="text-sm text-muted-foreground">{item.method} · {item.duration}</p><p className="mt-1 text-sm">{item.instructions}</p>{item.estimated ? <Badge variant="outline">{text("Estimated", "Estimado")}</Badge> : null}</article>)}</div></section>
              <section className="border-y border-border py-5 lg:border lg:p-5"><h3 className="flex items-center gap-2 text-xl font-semibold"><ShoppingBasket className="h-5 w-5 text-primary" />{text("Shopping list", "Lista de la compra")}</h3><p className="mt-1 text-xs text-muted-foreground">{plan.supermarketNotice}</p><div className="mt-4 space-y-2">{plan.shoppingList.map((item, index) => <div key={`${item.name}-${item.unit}-${index}`} className="flex items-start justify-between gap-3 border-b border-border pb-2 text-sm"><span><span className="block font-semibold">{item.name}</span><span className="text-xs text-muted-foreground">{item.category}</span></span><span className="text-right">{item.quantity || text("To taste", "Al gusto")} {item.unit}{item.estimated ? <Badge variant="outline" className="ml-1">{text("Estimated", "Estimado")}</Badge> : null}</span></div>)}</div></section>
            </div>

            {plan.assumptions.length ? <section className="rounded-xl border border-primary/25 bg-primary/5 p-4"><h3 className="font-semibold">{text("Assumptions to review", "Supuestos que debes revisar")}</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{plan.assumptions.map((item, index) => <li key={index}>{item}</li>)}</ul></section> : null}
          </div> : <div className="grid min-h-[520px] place-items-center border-y border-border text-center"><div className="max-w-md py-12"><span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-secondary text-primary"><PackageCheck className="h-8 w-8" /></span><h2 className="mt-5 text-2xl font-semibold">{text("Your week will appear here", "Tu semana aparecerá aquí")}</h2><p className="mt-2 text-muted-foreground">{text("Configure people, meals and preferences. The result includes recipes, cooking sessions, storage and one consolidated list.", "Configura personas, comidas y preferencias. El resultado incluye recetas, sesiones, conservación y una lista consolidada.")}</p></div></div>}
        </section>
      </div>

      {isPremium && savedPlans.length > 0 ? <section className="border-t border-border pt-6"><h2 className="text-2xl font-semibold">{text("Saved plans", "Planes guardados")}</h2><div className="mt-4 divide-y divide-border border-y border-border">{savedPlans.map((stored) => <article key={stored.id} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"><button type="button" className="text-left" onClick={() => { setConfig(stored.config); setPlan(stored.plan); }}><span className="block font-semibold">{stored.title}</span><span className="text-sm text-muted-foreground">{new Date(stored.updatedAt).toLocaleDateString()} · {stored.config.days} {text("days", "días")} · {stored.config.people} <Users className="inline h-4 w-4" /></span></button><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => { setConfig(stored.config); setPlan(stored.plan); }}><Check className="mr-1 h-4 w-4" />{text("Open", "Abrir")}</Button><Button variant="ghost" size="icon" aria-label={text("Delete plan", "Eliminar plan")} onClick={() => void remove(stored)}><Trash2 className="h-4 w-4" /></Button></div></article>)}</div></section> : null}

      <PremiumModal open={premiumOpen} onOpenChange={setPremiumOpen} title={text("Premium feature", "Función Premium")} description={text("You need a Premium subscription to generate and save weekly batch cooking plans with their shopping list.", "Necesitas una suscripción Premium para generar y guardar planes semanales de batch cooking con su lista de la compra.")} primaryLabel={text("Upgrade to Premium", "Mejorar a Premium")} secondaryLabel={text("Not now", "Ahora no")} />
    </div>
  );
}

