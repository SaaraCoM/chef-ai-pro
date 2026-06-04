import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, ChefHat, ShoppingBasket, Clock, Refrigerator, ListOrdered, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { toast } from "sonner";
import { batchCookingService, type BatchCookingPlan } from "@/services/batchCookingService";
import { useAuthStore } from "@/features/auth/authStore";
import { mealPlanService } from "@/services/mealPlanService";
import { firestoreService } from "@/services/firestoreService";
import type { Recipe } from "@/models/recipe";
import { Seo } from "@/components/Seo";

function isoAddDays(start: string, n: number) {
  const d = new Date(start + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

async function persistPlanToPlanner(uid: string, plan: BatchCookingPlan) {
  const weekStart = mealPlanService.weekStart();
  const week = await mealPlanService.getWeek(uid, weekStart);
  const days = { ...week.days };
  // Build slot order: lunch d0, dinner d0, lunch d1, dinner d1, ...
  const slots: Array<{ date: string; slot: "lunch" | "dinner" }> = [];
  for (let i = 0; i < 7; i++) {
    slots.push({ date: isoAddDays(weekStart, i), slot: "lunch" });
    slots.push({ date: isoAddDays(weekStart, i), slot: "dinner" });
  }

  let slotIdx = 0;
  for (const r of plan.recipes) {
    // Build a minimal Recipe and persist it so it has a real id
    const recipe: Recipe = {
      title: r.title,
      summary: { whatItIs: r.notes ?? "", difficulty: "Fácil", estimatedTimeMinutes: r.cookMinutes },
      assumptions: [],
      kcal: 0,
      servings: r.servings,
      baseServings: r.servings,
      ingredients: (r.mainIngredients ?? []).map((name) => ({ name, quantity: 0, unit: "", substitutions: [] })),
      tools: [],
      steps: [],
      keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
      variations: [],
    };
    const id = await firestoreService.saveRecipe(uid, recipe);

    // Find next free slot, skipping the ones already filled with this recipe id/title
    while (slotIdx < slots.length) {
      const { date, slot } = slots[slotIdx];
      const dayObj = days[date] ?? {};
      const existing = dayObj[slot];
      const alreadyHere = existing && (existing.recipeId === id || existing.title.toLowerCase() === r.title.toLowerCase());
      if (!existing) {
        days[date] = { ...dayObj, [slot]: { recipeId: id, title: r.title } };
        slotIdx++;
        break;
      }
      if (alreadyHere) { slotIdx++; break; } // de-dup
      slotIdx++;
    }
    if (slotIdx >= slots.length) break;
  }

  await mealPlanService.upsertWeek(uid, weekStart, { days });
}

export default function BatchCookingPage() {
  const { user, profile } = useAuthStore();
  const [servings, setServings] = useState(2);
  const [meals, setMeals] = useState(8);
  const [preferences, setPreferences] = useState("");
  const [plan, setPlan] = useState<BatchCookingPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [plannerTitles, setPlannerTitles] = useState<string[]>([]);

  const restrictions = useMemo(() => profile?.preferences.intolerances ?? [], [profile]);
  const tools = useMemo(() => profile?.preferences.tools ?? [], [profile]);

  useEffect(() => {
    void (async () => {
      if (!user) return;
      try {
        const week = await mealPlanService.getWeek(user.uid, mealPlanService.weekStart());
        const ids = new Set<string>();
        Object.values(week.days).forEach((d) => {
          if (d.lunch?.recipeId) ids.add(d.lunch.recipeId);
          if (d.dinner?.recipeId) ids.add(d.dinner.recipeId);
        });
        const titles: string[] = [];
        for (const id of ids) {
          const r = await firestoreService.getRecipe(user.uid, id).catch(() => null);
          if (r) titles.push(r.title);
        }
        setPlannerTitles(titles);
      } catch { /* noop */ }
    })();
  }, [user]);

  const handleGenerate = async () => {
    setLoading(true); setPlan(null);
    try {
      const p = await batchCookingService.generate({
        mode: "generate",
        servings, meals, restrictions, tools, preferences,
      });
      setPlan(p);
      if (user) {
        try { await persistPlanToPlanner(user.uid, p); toast.success("Plan añadido al meal planner."); }
        catch (e) { console.error(e); toast.error("No se pudo guardar el plan en el planner."); }
      }
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };

  const handleConsolidate = async () => {
    if (plannerTitles.length === 0) { toast.error("No tienes recetas en el planner de esta semana."); return; }
    setLoading(true); setPlan(null);
    try {
      const p = await batchCookingService.generate({
        mode: "consolidate",
        restrictions, tools,
        existingRecipes: plannerTitles,
      });
      setPlan(p);
      if (user) {
        try { await persistPlanToPlanner(user.uid, p); toast.success("Plan añadido al meal planner."); }
        catch (e) { console.error(e); }
      }
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Seo title="Batch cooking — ChefIA Pro" description="Cocina una vez y come toda la semana con un plan optimizado por IA: lista de la compra, pasos y conservación." path="/batch-cooking" noIndex />
      <PageHeader
        title="Batch cooking"
        subtitle="Cocina una vez, come toda la semana. Genera un plan optimizado o consolida tu planner."
      />

      <Tabs defaultValue="generate" className="mt-4">
        <TabsList>
          <TabsTrigger value="generate"><Sparkles className="mr-2 h-4 w-4" /> Generar plan</TabsTrigger>
          <TabsTrigger value="consolidate"><ListOrdered className="mr-2 h-4 w-4" /> Desde mi planner</TabsTrigger>
        </TabsList>

        <TabsContent value="generate">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <div>
              <label className="text-xs text-muted-foreground">Raciones por comida</label>
              <Input type="number" min={1} max={10} value={servings} onChange={(e) => setServings(Math.max(1, +e.target.value || 1))} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Nº de comidas a preparar</label>
              <Input type="number" min={2} max={20} value={meals} onChange={(e) => setMeals(Math.max(2, +e.target.value || 2))} />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-muted-foreground">Preferencias (opcional)</label>
              <Textarea placeholder="Ej. mediterráneo, alto en proteína, sin pescado…" value={preferences} onChange={(e) => setPreferences(e.target.value)} />
            </div>
            <Button onClick={handleGenerate} disabled={loading} className="gradient-primary text-primary-foreground sm:col-span-2">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ChefHat className="mr-2 h-4 w-4" />}
              Generar plan de batch cooking
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="consolidate">
          <Card className="space-y-3 p-5">
            <p className="text-sm text-muted-foreground">
              Recetas detectadas en tu planner de esta semana:
            </p>
            {plannerTitles.length === 0 ? (
              <p className="text-sm text-muted-foreground">— No hay recetas en el planner aún.</p>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {plannerTitles.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            )}
            <Button onClick={handleConsolidate} disabled={loading || plannerTitles.length === 0} className="gradient-primary text-primary-foreground">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ListOrdered className="mr-2 h-4 w-4" />}
              Consolidar en una jornada
            </Button>
          </Card>
        </TabsContent>
      </Tabs>

      {plan && (
        <div className="mt-6 space-y-4 animate-fade-in">
          <Card className="p-5">
            <h2 className="text-2xl font-semibold">{plan.title}</h2>
            <p className="mt-1 text-muted-foreground">{plan.summary}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" /> {plan.totalTimeMinutes} min</span>
              <span className="inline-flex items-center gap-1"><ChefHat className="h-4 w-4" /> {plan.servingsTotal} raciones</span>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><ChefHat className="h-4 w-4 text-primary" /> Recetas del lote</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {plan.recipes.map((r, i) => (
                <div key={i} className="rounded-lg border p-3">
                  <div className="font-medium">{r.title}</div>
                  <div className="text-xs text-muted-foreground">{r.servings} raciones · {r.cookMinutes} min</div>
                  <div className="mt-1 text-xs">{r.mainIngredients?.join(", ")}</div>
                  {r.notes && <div className="mt-1 text-xs text-muted-foreground">{r.notes}</div>}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><ShoppingBasket className="h-4 w-4 text-primary" /> Lista de la compra</h3>
            <ul className="grid gap-1 text-sm sm:grid-cols-2">
              {plan.shoppingList.map((it, i) => (
                <li key={i} className="flex justify-between border-b py-1">
                  <span>{it.name}</span>
                  <span className="text-muted-foreground">{it.quantity} {it.unit}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><ListOrdered className="h-4 w-4 text-primary" /> Orden de cocinado</h3>
            <ol className="space-y-2 text-sm">
              {plan.cookingOrder.map((s) => (
                <li key={s.step} className="rounded-lg border p-3">
                  <div className="font-medium">Paso {s.step} · {s.timeMinutes} min</div>
                  <div>{s.action}</div>
                  {s.parallelWith && s.parallelWith.length > 0 && (
                    <div className="mt-1 text-xs text-muted-foreground">En paralelo: {s.parallelWith.join(", ")}</div>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          {plan.storageTips?.length > 0 && (
            <Card className="p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold"><Refrigerator className="h-4 w-4 text-primary" /> Conservación</h3>
              <ul className="list-disc pl-5 text-sm">
                {plan.storageTips.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}