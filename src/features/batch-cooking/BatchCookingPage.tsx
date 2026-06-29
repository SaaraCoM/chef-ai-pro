import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Loader2, ChefHat, ShoppingBasket, Clock, Refrigerator, ListOrdered, Sparkles,
  CalendarPlus, Shuffle, Plus,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { toast } from "sonner";
import { batchCookingService, type BatchCookingPlan } from "@/services/batchCookingService";
import { useAuthStore } from "@/features/auth/authStore";
import { mealPlanService, type MealSlotKey, type MealDay } from "@/services/mealPlanService";
import { firestoreService } from "@/services/firestoreService";
import type { Recipe } from "@/models/recipe";
import { Seo } from "@/components/Seo";
import { useTranslation } from "@/i18n/LanguageProvider";

function isoAddDays(start: string, n: number) {
  const d = new Date(start + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function buildRecipeFromBatch(r: BatchCookingPlan["recipes"][number], batchId: string, difficulty: string): Recipe {
  return {
    title: r.title,
    source: "batch_cooking",
    batchId,
    summary: { whatItIs: r.notes ?? "", difficulty, estimatedTimeMinutes: r.cookMinutes },
    assumptions: [],
    kcal: 0,
    servings: r.servings,
    baseServings: r.servings,
    ingredients: (r.mainIngredients ?? []).map((name) => ({ name, quantity: 0, unit: "", substitutions: [], budgetSubstitutions: [] })),
    tools: [],
    steps: [],
    keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
    variations: [],
  };
}

const SLOT_OPTIONS: Array<{ key: MealSlotKey; label: string }> = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Comida" },
  { key: "dinner", label: "Cena" },
  { key: "snack", label: "Snack" },
];

const AUTO_ROTATION: MealSlotKey[] = ["lunch", "dinner"];

export default function BatchCookingPage() {
  const { user, profile } = useAuthStore();
  const { language, text } = useTranslation();
  const responseLanguage = language === "es" ? "Spanish" : language === "de" ? "German" : language === "it" ? "Italian" : language === "fr" ? "French" : language === "pt" ? "Portuguese" : "English";
  const [servings, setServings] = useState(2);
  const [meals, setMeals] = useState(8);
  const [preferences, setPreferences] = useState("");
  const [plan, setPlan] = useState<BatchCookingPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [batchId] = useState<string>(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);

  // Add-to-planner dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"single" | "all">("single");
  const [dialogRecipeIdx, setDialogRecipeIdx] = useState<number | null>(null);
  const [dialogWeekStart, setDialogWeekStart] = useState<string>(mealPlanService.weekStart());
  const [dialogDate, setDialogDate] = useState<string>(mealPlanService.weekStart());
  const [dialogSlot, setDialogSlot] = useState<MealSlotKey>("lunch");
  const [conflictChoice, setConflictChoice] = useState<"replace" | "alt" | "cancel">("replace");

  const [plannerTitles, setPlannerTitles] = useState<string[]>([]);

  const restrictions = useMemo(() => profile?.preferences.intolerances ?? [], [profile]);
  const tools = useMemo(() => profile?.preferences.tools ?? [], [profile]);
  const studentBudget = profile?.preferences.weeklyBudgetEuros ?? 25;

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
        const recipes = await Promise.all(
          Array.from(ids).map((id) => firestoreService.getRecipe(user.uid, id).catch(() => null)),
        );
        const titles = recipes.map((recipe) => recipe?.title ?? "").filter(Boolean);
        setPlannerTitles(titles);
      } catch { /* noop */ }
    })();
  }, [user]);

  const handleGenerate = async () => {
    setLoading(true); setPlan(null);
    try {
      const p = await batchCookingService.generate({
        mode: "generate",
        servings, meals, restrictions, tools, preferences: `${preferences}\nReturn all user-facing content in ${responseLanguage}.`,
      });
      setPlan(p);
      toast.success(text("Plan generated. Add it to the planner whenever you like.", "Plan generado. Añádelo al planificador cuando quieras."));
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };

  const handleConsolidate = async () => {
    if (plannerTitles.length === 0) { toast.error(text("There are no recipes in this week's planner.", "No tienes recetas en el planner de esta semana.")); return; }
    setLoading(true); setPlan(null);
    try {
      const p = await batchCookingService.generate({
        mode: "consolidate",
        restrictions, tools,
        existingRecipes: plannerTitles,
        preferences: `Return all user-facing content in ${responseLanguage}.`,
      });
      setPlan(p);
      toast.success(text("Plan consolidated.", "Plan consolidado."));
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };

  const openSingleDialog = (idx: number) => {
    setDialogMode("single");
    setDialogRecipeIdx(idx);
    setDialogDate(dialogWeekStart);
    setDialogSlot("lunch");
    setConflictChoice("replace");
    setDialogOpen(true);
  };
  const openAllDialog = () => {
    setDialogMode("all");
    setDialogRecipeIdx(null);
    setConflictChoice("replace");
    setDialogOpen(true);
  };

  async function persistRecipeAndGetId(r: BatchCookingPlan["recipes"][number]): Promise<string> {
    if (!user) throw new Error("no user");
    return await firestoreService.saveRecipe(user.uid, buildRecipeFromBatch(r, batchId, text("Easy", "Fácil")));
  }

  const handleAddSingle = async () => {
    if (!plan || !user || dialogRecipeIdx === null) return;
    setBusy(true);
    try {
      const r = plan.recipes[dialogRecipeIdx];
      const id = await persistRecipeAndGetId(r);
      const week = await mealPlanService.getWeek(user.uid, dialogWeekStart);
      const days: Record<string, MealDay> = { ...week.days };
      const day: MealDay = { ...(days[dialogDate] ?? {}) };
      const existing = day[dialogSlot];
      if (existing) {
        if (conflictChoice === "cancel") { setDialogOpen(false); setBusy(false); return; }
        if (conflictChoice === "alt") {
          day[dialogSlot] = { ...existing, alt: { recipeId: id, title: r.title, source: "batch_cooking", batchId } };
        } else {
          day[dialogSlot] = { recipeId: id, title: r.title, source: "batch_cooking", batchId };
        }
      } else {
        day[dialogSlot] = { recipeId: id, title: r.title, source: "batch_cooking", batchId };
      }
      days[dialogDate] = day;
      await mealPlanService.upsertWeek(user.uid, dialogWeekStart, { days });
      toast.success(text(`"${r.title}" added to the planner.`, `"${r.title}" añadida al planificador.`));
      setDialogOpen(false);
    } catch (e) {
      console.error(e);
      toast.error(text("Could not add it to the planner.", "No se pudo añadir al planificador."));
    } finally { setBusy(false); }
  };

  const handleAddAll = async (auto: boolean) => {
    if (!plan || !user) return;
    setBusy(true);
    try {
      const week = await mealPlanService.getWeek(user.uid, dialogWeekStart);
      const days: Record<string, MealDay> = { ...week.days };
      let added = 0;
      let skipped = 0;
      // Build distribution: starts at dialogDate / dialogSlot when manual, else lunch d0/dinner d0...
      const slotQueue: Array<{ date: string; slot: MealSlotKey }> = [];
      if (auto) {
        for (let i = 0; i < 7; i++) {
          for (const s of AUTO_ROTATION) slotQueue.push({ date: isoAddDays(dialogWeekStart, i), slot: s });
        }
      } else {
        // start from dialogDate/dialogSlot, then continue alternating in the week
        const startIdx = Math.max(0, (new Date(dialogDate + "T00:00:00").getTime() - new Date(dialogWeekStart + "T00:00:00").getTime()) / 86400000);
        for (let i = Math.floor(startIdx); i < 7; i++) {
          for (const s of AUTO_ROTATION) {
            if (i === Math.floor(startIdx) && AUTO_ROTATION.indexOf(s) < AUTO_ROTATION.indexOf(dialogSlot === "breakfast" || dialogSlot === "snack" ? "lunch" : dialogSlot)) continue;
            slotQueue.push({ date: isoAddDays(dialogWeekStart, i), slot: s });
          }
        }
      }
      let qi = 0;
      for (const r of plan.recipes) {
        const id = await persistRecipeAndGetId(r);
        // find next free slot
        let placed = false;
        while (qi < slotQueue.length) {
          const { date, slot } = slotQueue[qi++];
          const day = days[date] ?? {};
          const existing = day[slot];
          if (existing) {
            if (conflictChoice === "replace") {
              days[date] = { ...day, [slot]: { recipeId: id, title: r.title, source: "batch_cooking", batchId } };
              placed = true; break;
            }
            // alt or cancel: skip this slot
            continue;
          }
          days[date] = { ...day, [slot]: { recipeId: id, title: r.title, source: "batch_cooking", batchId } };
          placed = true; break;
        }
        if (placed) added++; else skipped++;
        if (qi >= slotQueue.length) break;
      }
      await mealPlanService.upsertWeek(user.uid, dialogWeekStart, { days });
      if (skipped > 0) toast.success(text(`${added} recipes distributed. ${skipped} had no free slot.`, `Distribuidas ${added} recetas. ${skipped} sin hueco libre.`));
      else toast.success(text(`${added} recipes distributed in the planner.`, `Distribuidas ${added} recetas en el planificador.`));
      setDialogOpen(false);
    } catch (e) {
      console.error(e);
      toast.error(text("The recipes could not be distributed in the planner.", "No se pudo distribuir en el planificador."));
    } finally { setBusy(false); }
  };

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => isoAddDays(dialogWeekStart, i));
  }, [dialogWeekStart]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Seo title="Batch cooking — NotCooked" description={text("Cook once and eat all week with an AI-optimized plan.", "Cocina una vez y come toda la semana con un plan optimizado por IA: lista de la compra, pasos y conservación.")} path="/batch-cooking" noIndex />
      <PageHeader
        title="Batch cooking"
        subtitle={text("Cook once, eat all week. Generate an optimized plan or consolidate your planner.", "Cocina una vez, come toda la semana. Genera un plan optimizado o consolida tu planner.")}
      />

      <Tabs defaultValue="generate" className="mt-4">
        <TabsList>
          <TabsTrigger value="generate"><Sparkles className="mr-2 h-4 w-4" /> {text("Generate plan", "Generar plan")}</TabsTrigger>
          <TabsTrigger value="consolidate"><ListOrdered className="mr-2 h-4 w-4" /> {text("From my planner", "Desde mi planner")}</TabsTrigger>
        </TabsList>

        <TabsContent value="generate">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <div>
              <label className="text-xs text-muted-foreground">{text("Servings per meal", "Raciones por comida")}</label>
              <Input type="number" min={1} max={10} value={servings} onChange={(e) => setServings(Math.max(1, +e.target.value || 1))} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">{text("Meals to prepare", "Nº de comidas a preparar")}</label>
              <Input type="number" min={2} max={20} value={meals} onChange={(e) => setMeals(Math.max(2, +e.target.value || 2))} />
            </div>
            <div className="sm:col-span-2">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-muted-foreground">{text("Preferences (optional)", "Preferencias (opcional)")}</label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPreferences(text(
                    `Affordable weekly student menu. Approximate budget: ${studentBudget} euros. Prioritize rice, pasta, legumes, eggs, frozen vegetables, canned food, and 20-minute recipes with few tools.`,
                    `Menú semanal barato y rápido para estudiante. Presupuesto aproximado ${studentBudget} euros. Prioriza arroz, pasta, legumbres, huevos, verduras congeladas, conservas y recetas de 20 minutos con pocos utensilios.`,
                  ))}
                >
                  {text("Budget student mode", "Modo estudiante barato")}
                </Button>
              </div>
              <Textarea placeholder={text("E.g. Mediterranean, high protein, no fish…", "Ej. mediterráneo, alto en proteína, sin pescado…")} value={preferences} onChange={(e) => setPreferences(e.target.value)} />
            </div>
            <Button onClick={handleGenerate} disabled={loading} className="bg-primary text-primary-foreground hover:bg-primary/90 sm:col-span-2">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ChefHat className="mr-2 h-4 w-4" />}
              {text("Generate batch cooking plan", "Generar plan de batch cooking")}
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="consolidate">
          <Card className="space-y-3 p-5">
            <p className="text-sm text-muted-foreground">
              {text("Recipes found in this week's planner:", "Recetas detectadas en tu planner de esta semana:")}
            </p>
            {plannerTitles.length === 0 ? (
              <p className="text-sm text-muted-foreground">— {text("There are no recipes in the planner yet.", "No hay recetas en el planner aún.")}</p>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {plannerTitles.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            )}
            <Button onClick={handleConsolidate} disabled={loading || plannerTitles.length === 0} className="bg-primary text-primary-foreground hover:bg-primary/90">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ListOrdered className="mr-2 h-4 w-4" />}
              {text("Consolidate into one session", "Consolidar en una jornada")}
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
              <span className="inline-flex items-center gap-1"><ChefHat className="h-4 w-4" /> {plan.servingsTotal} {text("servings", "raciones")}</span>
            </div>
            {user && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={openAllDialog} className="bg-primary text-primary-foreground hover:bg-primary/90">
                  <CalendarPlus className="mr-2 h-4 w-4" /> {text("Add all to planner", "Añadir todo al planificador")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setDialogMode("all"); setConflictChoice("replace"); setDialogOpen(true); }}>
                  <Shuffle className="mr-2 h-4 w-4" /> {text("Distribute automatically", "Distribuir automáticamente")}
                </Button>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><ChefHat className="h-4 w-4 text-primary" /> {text("Batch recipes", "Recetas del lote")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {plan.recipes.map((r, i) => (
                <div key={i} className="rounded-lg border p-3">
                  <div className="font-medium">{r.title}</div>
                  <div className="text-xs text-muted-foreground">{r.servings} {text("servings", "raciones")} · {r.cookMinutes} min</div>
                  <div className="mt-1 text-xs">{r.mainIngredients?.join(", ")}</div>
                  {r.notes && <div className="mt-1 text-xs text-muted-foreground">{r.notes}</div>}
                  {user && (
                    <div className="mt-2">
                      <Button size="sm" variant="outline" onClick={() => openSingleDialog(i)}>
                        <Plus className="mr-1 h-3 w-3" /> {text("Add to planner", "Añadir al planificador")}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><ShoppingBasket className="h-4 w-4 text-primary" /> {text("Shopping list", "Lista de la compra")}</h3>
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
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><ListOrdered className="h-4 w-4 text-primary" /> {text("Cooking order", "Orden de cocinado")}</h3>
            <ol className="space-y-2 text-sm">
              {plan.cookingOrder.map((s) => (
                <li key={s.step} className="rounded-lg border p-3">
                  <div className="font-medium">{text("Step", "Paso")} {s.step} · {s.timeMinutes} min</div>
                  <div>{s.action}</div>
                  {s.parallelWith && s.parallelWith.length > 0 && (
                    <div className="mt-1 text-xs text-muted-foreground">{text("In parallel", "En paralelo")}: {s.parallelWith.join(", ")}</div>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          {plan.storageTips?.length > 0 && (
            <Card className="p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold"><Refrigerator className="h-4 w-4 text-primary" /> {text("Storage", "Conservación")}</h3>
              <ul className="list-disc pl-5 text-sm">
                {plan.storageTips.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </Card>
          )}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogMode === "single" ? text("Add recipe to planner", "Añadir receta al planificador") : text("Add batch to planner", "Añadir lote al planificador")}
            </DialogTitle>
            <DialogDescription>
              {dialogMode === "single"
                ? text("Choose the date and meal type.", "Elige fecha y tipo de comida.")
                : text("Batch recipes will be distributed across free lunch and dinner slots.", "Se distribuirán las recetas del lote en huecos libres alternando comida y cena.")}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div>
              <label className="text-xs text-muted-foreground">{text("Week (Monday)", "Semana (lunes)")}</label>
              <Input type="date" value={dialogWeekStart} onChange={(e) => {
                const v = e.target.value || mealPlanService.weekStart();
                setDialogWeekStart(v);
                setDialogDate(v);
              }} />
            </div>

            {dialogMode === "single" && (
              <>
                <div>
                  <label className="text-xs text-muted-foreground">{text("Day", "Día")}</label>
                  <Select value={dialogDate} onValueChange={setDialogDate}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {weekDays.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">{text("Meal type", "Tipo de comida")}</label>
                  <Select value={dialogSlot} onValueChange={(v) => setDialogSlot(v as MealSlotKey)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SLOT_OPTIONS.map((s) => <SelectItem key={s.key} value={s.key}>{language === "es" ? s.label : ({ breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" }[s.key])}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div>
              <label className="text-xs text-muted-foreground">{text("If the slot already contains a recipe", "Si hay receta existente en ese hueco")}</label>
              <Select value={conflictChoice} onValueChange={(v) => setConflictChoice(v as "replace" | "alt" | "cancel")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="replace">{text("Replace", "Sustituir")}</SelectItem>
                  <SelectItem value="alt">{text("Add as a second option", "Añadir como segunda opción")}</SelectItem>
                  <SelectItem value="cancel">{text("Cancel / skip", "Cancelar / saltar")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={busy}>{text("Cancel", "Cancelar")}</Button>
            {dialogMode === "single" ? (
              <Button onClick={handleAddSingle} disabled={busy} className="bg-primary text-primary-foreground hover:bg-primary/90">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarPlus className="mr-2 h-4 w-4" />} {text("Add", "Añadir")}
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => handleAddAll(false)} disabled={busy}>
                  {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarPlus className="mr-2 h-4 w-4" />} {text("Add all", "Añadir todo")}
                </Button>
                <Button onClick={() => handleAddAll(true)} disabled={busy} className="bg-primary text-primary-foreground hover:bg-primary/90">
                  {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shuffle className="mr-2 h-4 w-4" />} {text("Auto-distribute", "Distribuir auto")}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
