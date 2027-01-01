import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  ChefHat,
  Clock,
  FileDown,
  ListOrdered,
  Loader2,
  Plus,
  Refrigerator,
  ShoppingBasket,
  Shuffle,
  Sparkles,
  Store,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/PageHeader";
import { Seo } from "@/components/Seo";
import { DinersTable3D } from "@/components/three/DinersTable3D";
import { KitchenAppliances3D } from "@/components/three/KitchenAppliances3D";
import { Fridge3D } from "@/components/three/Fridge3D";
import { LoadingPot3D } from "@/components/three/LoadingPot3D";
import {
  SupermarketCartLane,
  SUPERMARKETS,
  readStoredSupermarket,
  type SupermarketOption,
} from "@/components/three/SupermarketCartLane";
import { TimerControls } from "@/features/cook-mode/TimerControls";
import { useAuthStore } from "@/features/auth/authStore";
import { batchCookingService, type BatchCookingPlan } from "@/services/batchCookingService";
import { mealPlanService, type MealDay, type MealSlotKey } from "@/services/mealPlanService";
import { firestoreService } from "@/services/firestoreService";
import { pdfService } from "@/services/pdfService";
import type { Recipe } from "@/models/recipe";
import { cn } from "@/lib/utils";

function isoAddDays(start: string, n: number) {
  const d = new Date(start + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function buildRecipeFromBatch(r: BatchCookingPlan["recipes"][number], batchId: string): Recipe {
  return {
    title: r.title,
    source: "batch_cooking",
    batchId,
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
}

const SLOT_OPTIONS: Array<{ key: MealSlotKey; label: string }> = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Comida" },
  { key: "dinner", label: "Cena" },
  { key: "snack", label: "Snack" },
];

const AUTO_ROTATION: MealSlotKey[] = ["lunch", "dinner"];

const MEAL_PRESETS = [4, 6, 8, 10, 12];
const FRIDGE_QUICK = ["Pollo", "Huevos", "Arroz", "Tomate", "Patata", "Espinacas", "Garbanzos", "Pasta"];

const WIZARD_STEPS = [
  { id: 0, label: "Comensales", icon: Users },
  { id: 1, label: "Cocina", icon: ChefHat },
  { id: 2, label: "Nevera", icon: Refrigerator },
  { id: 3, label: "Súper", icon: Store },
] as const;

export default function BatchCookingPage() {
  const { user, profile } = useAuthStore();
  const [step, setStep] = useState(0);
  const [servings, setServings] = useState(2);
  const [meals, setMeals] = useState(8);
  const [selectedTools, setSelectedTools] = useState<string[]>(() => profile?.preferences.tools ?? ["Sartén", "Olla", "Vitrocerámica"]);
  const [fridgeItems, setFridgeItems] = useState<string[]>([]);
  const [fridgeDraft, setFridgeDraft] = useState("");
  const [supermarketId, setSupermarketId] = useState<string>(() => readStoredSupermarket());
  const [preferences, setPreferences] = useState("");
  const [plan, setPlan] = useState<BatchCookingPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [batchId] = useState<string>(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [activeTimerStep, setActiveTimerStep] = useState<number | null>(null);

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
  const selectedStore = useMemo(
    () => SUPERMARKETS.find((s) => s.id === supermarketId) ?? SUPERMARKETS[0],
    [supermarketId],
  );

  useEffect(() => {
    if (profile?.preferences.tools?.length) {
      setSelectedTools(profile.preferences.tools);
    }
  }, [profile]);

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

  const toggleTool = (tool: string) => {
    setSelectedTools((prev) => (prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]));
  };

  const addFridgeItem = (raw: string) => {
    const clean = raw.trim();
    if (!clean || fridgeItems.includes(clean)) return;
    setFridgeItems((prev) => [...prev, clean]);
    setFridgeDraft("");
  };

  const handleGenerate = async () => {
    setLoading(true);
    setPlan(null);
    const mergedPrefs = [
      preferences.trim(),
      fridgeItems.length > 0 ? `Aprovechar ingredientes de la nevera: ${fridgeItems.join(", ")}` : "",
      `Supermercado habitual: ${selectedStore.name}`,
    ].filter(Boolean).join(". ");

    try {
      const p = await batchCookingService.generate({
        mode: "generate",
        servings,
        meals,
        restrictions,
        tools: selectedTools,
        preferences: mergedPrefs,
      });
      setPlan(p);
      toast.success("Plan listo");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleConsolidate = async () => {
    if (plannerTitles.length === 0) {
      toast.error("No tienes recetas en el planner.");
      return;
    }
    setLoading(true);
    setPlan(null);
    try {
      const p = await batchCookingService.generate({
        mode: "consolidate",
        restrictions,
        tools: selectedTools,
        existingRecipes: plannerTitles,
      });
      setPlan(p);
      toast.success("Plan listo");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleExportBatchPdf = () => {
    if (!plan) return;
    try {
      const now = new Date().toISOString();
      pdfService.downloadShoppingList({
        list: {
          id: batchId,
          userId: user?.uid ?? "guest",
          title: `${plan.title} (${selectedStore.name})`,
          sourceType: "manual",
          sourceId: null,
          weekStart: null,
          createdAt: now,
          updatedAt: now,
        },
        items: plan.shoppingList.map((it, idx) => ({
          id: `batch-item-${idx}`,
          listId: batchId,
          name: it.name,
          quantity: typeof it.quantity === "number" ? it.quantity : Number(it.quantity) || null,
          unit: it.unit || "",
          category: "Otros",
          checked: false,
          recipeIds: [],
          notes: "",
          sortOrder: idx,
        })),
      });
      toast.success(`PDF exportado · ${selectedStore.name}`);
    } catch {
      toast.error("No se pudo exportar el PDF");
    }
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
    return await firestoreService.saveRecipe(user.uid, buildRecipeFromBatch(r, batchId));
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
      toast.success(`"${r.title}" añadida`);
      setDialogOpen(false);
    } catch {
      toast.error("No se pudo añadir");
    } finally {
      setBusy(false);
    }
  };

  const handleAddAll = async (auto: boolean) => {
    if (!plan || !user) return;
    setBusy(true);
    try {
      const week = await mealPlanService.getWeek(user.uid, dialogWeekStart);
      const days: Record<string, MealDay> = { ...week.days };
      let added = 0;
      const slotQueue: Array<{ date: string; slot: MealSlotKey }> = [];
      if (auto) {
        for (let i = 0; i < 7; i++) {
          for (const s of AUTO_ROTATION) slotQueue.push({ date: isoAddDays(dialogWeekStart, i), slot: s });
        }
      } else {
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
        while (qi < slotQueue.length) {
          const { date, slot } = slotQueue[qi++];
          const day = days[date] ?? {};
          if (day[slot] && conflictChoice !== "replace") continue;
          days[date] = { ...day, [slot]: { recipeId: id, title: r.title, source: "batch_cooking", batchId } };
          added++;
          break;
        }
        if (qi >= slotQueue.length) break;
      }
      await mealPlanService.upsertWeek(user.uid, dialogWeekStart, { days });
      toast.success(`${added} recetas añadidas al planner`);
      setDialogOpen(false);
    } catch {
      toast.error("No se pudo distribuir");
    } finally {
      setBusy(false);
    }
  };

  const weekDays = useMemo(
    () => Array.from({ length: 7 }).map((_, i) => isoAddDays(dialogWeekStart, i)),
    [dialogWeekStart],
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Seo title="Batch cooking — NotCooked" description="Plan guiado de batch cooking en 3D." path="/batch-cooking" noIndex />
      <PageHeader title="Batch cooking" subtitle="Prepara tu semana paso a paso" />

      <Tabs defaultValue="generate">
        <TabsList className="rounded-2xl bg-secondary/70 p-1">
          <TabsTrigger value="generate" className="rounded-xl"><Sparkles className="mr-1.5 h-4 w-4" /> Guiado</TabsTrigger>
          <TabsTrigger value="consolidate" className="rounded-xl"><ListOrdered className="mr-1.5 h-4 w-4" /> Desde mi planner</TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="mt-5 space-y-5">
          {/* Stepper rail */}
          <div className="grid grid-cols-4 gap-2">
            {WIZARD_STEPS.map((s) => {
              const Icon = s.icon;
              const active = step === s.id;
              const passed = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-all sm:text-sm",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : passed
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border/70 bg-card text-muted-foreground hover:border-primary/30",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-border/70 bg-card py-12">
              <LoadingPot3D className="h-44 w-44" />
              <p className="font-display text-lg font-bold text-foreground">Preparando tu lote…</p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                {step === 0 && (
                  <div className="space-y-4">
                    <DinersTable3D value={servings} onChange={setServings} max={10} />
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-5 py-4">
                      <span className="font-display text-sm font-bold text-foreground">Comidas a preparar</span>
                      <div className="flex flex-wrap gap-1.5">
                        {MEAL_PRESETS.map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setMeals(n)}
                            className={cn(
                              "h-9 min-w-[42px] rounded-xl border px-3 text-sm font-bold tabular-nums transition-colors",
                              meals === n
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border/70 bg-background text-muted-foreground hover:border-primary/40",
                            )}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <KitchenAppliances3D selectedTools={selectedTools} onToggleTool={toggleTool} />
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <Fridge3D itemCount={fridgeItems.length} loading={false} />
                    <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-5">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addFridgeItem(fridgeDraft);
                        }}
                        className="flex gap-2"
                      >
                        <Input
                          value={fridgeDraft}
                          onChange={(e) => setFridgeDraft(e.target.value)}
                          placeholder="Añadir ingrediente de tu nevera…"
                        />
                        <Button type="submit" variant="outline" size="icon" aria-label="Añadir">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </form>

                      {fridgeItems.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {fridgeItems.map((it) => (
                            <span
                              key={it}
                              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary"
                            >
                              {it}
                              <button
                                type="button"
                                onClick={() => setFridgeItems((prev) => prev.filter((x) => x !== it))}
                                aria-label={`Quitar ${it}`}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {FRIDGE_QUICK.filter((q) => !fridgeItems.includes(q)).map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => addFridgeItem(q)}
                            className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                          >
                            + {q}
                          </button>
                        ))}
                      </div>

                      <Textarea
                        value={preferences}
                        onChange={(e) => setPreferences(e.target.value)}
                        placeholder="Preferencia opcional (ej. alto en proteína, mediterráneo)…"
                        className="min-h-[72px] resize-none"
                      />
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <SupermarketCartLane
                    value={supermarketId}
                    onChange={(store: SupermarketOption) => setSupermarketId(store.id)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 0 || loading}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="rounded-xl"
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Anterior
            </Button>

            {step < WIZARD_STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
                className="rounded-xl gradient-primary px-6 font-bold text-primary-foreground"
              >
                Siguiente
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="rounded-xl gradient-primary px-6 font-bold text-primary-foreground shadow-elegant"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                Crear lote ({servings}p · {meals} comidas)
              </Button>
            )}
          </div>
        </TabsContent>

        <TabsContent value="consolidate" className="mt-5">
          <Card className="space-y-4 rounded-3xl border border-border/70 p-6">
            {plannerTitles.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin recetas en tu planner esta semana.</p>
            ) : (
              <ul className="space-y-1.5 text-sm font-medium">
                {plannerTitles.map((t, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    {t}
                  </li>
                ))}
              </ul>
            )}
            <Button onClick={handleConsolidate} disabled={loading || plannerTitles.length === 0} className="rounded-xl gradient-primary font-bold text-primary-foreground">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ListOrdered className="mr-2 h-4 w-4" />}
              Consolidar semana
            </Button>
          </Card>
        </TabsContent>
      </Tabs>

      {plan && (
        <div className="space-y-5 pt-2 animate-fade-in">
          <Card className="rounded-3xl border border-border/70 p-6">
            <h2 className="font-display text-2xl font-bold">{plan.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{plan.summary}</p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-primary" /> {plan.totalTimeMinutes} min</span>
              <span className="inline-flex items-center gap-1"><ChefHat className="h-3.5 w-3.5 text-primary" /> {plan.servingsTotal} raciones</span>
              <span className="inline-flex items-center gap-1"><Store className="h-3.5 w-3.5 text-primary" /> {selectedStore.name}</span>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={handleExportBatchPdf} className="rounded-xl">
                <FileDown className="mr-1.5 h-4 w-4" /> Lista PDF ({selectedStore.name})
              </Button>
              {user && (
                <>
                  <Button size="sm" onClick={openAllDialog} className="rounded-xl gradient-primary font-bold text-primary-foreground">
                    <CalendarPlus className="mr-1.5 h-4 w-4" /> Añadir al planner
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setDialogMode("all"); setConflictChoice("replace"); setDialogOpen(true); }} className="rounded-xl">
                    <Shuffle className="mr-1.5 h-4 w-4" /> Auto-distribuir
                  </Button>
                </>
              )}
            </div>
          </Card>

          <Card className="rounded-3xl border border-border/70 p-6">
            <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-bold"><ChefHat className="h-4 w-4 text-primary" /> Recetas</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {plan.recipes.map((r, i) => (
                <div key={i} className="rounded-2xl border border-border/60 bg-background/60 p-4">
                  <div className="font-semibold">{r.title}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">{r.servings} raciones · {r.cookMinutes} min</div>
                  <div className="mt-2 text-xs text-muted-foreground">{r.mainIngredients?.join(", ")}</div>
                  {user && (
                    <Button size="sm" variant="ghost" onClick={() => openSingleDialog(i)} className="mt-2 h-8 px-2 text-xs text-primary">
                      <Plus className="mr-1 h-3 w-3" /> Al planner
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card className="rounded-3xl border border-border/70 p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold"><ShoppingBasket className="h-4 w-4 text-primary" /> Compra · {selectedStore.name}</h3>
              <Button size="sm" variant="ghost" onClick={handleExportBatchPdf} className="h-8 text-xs text-primary">
                <FileDown className="mr-1 h-3.5 w-3.5" /> PDF
              </Button>
            </div>
            <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
              {plan.shoppingList.map((it, i) => (
                <li key={i} className="flex justify-between border-b border-border/50 py-1.5">
                  <span>{it.name}</span>
                  <span className="text-muted-foreground tabular-nums">{it.quantity} {it.unit}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="rounded-3xl border border-border/70 p-6">
            <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-bold"><ListOrdered className="h-4 w-4 text-primary" /> Orden de cocinado</h3>
            <ol className="space-y-3 text-sm">
              {plan.cookingOrder.map((s) => (
                <li key={s.step} className="rounded-2xl border border-border/60 bg-background/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">Paso {s.step} · {s.timeMinutes} min</span>
                    {s.timeMinutes > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setActiveTimerStep(activeTimerStep === s.step ? null : s.step)}
                        className="h-7 px-2 text-xs text-primary"
                      >
                        <Clock className="mr-1 h-3.5 w-3.5" />
                        {activeTimerStep === s.step ? "Ocultar reloj" : "Temporizador"}
                      </Button>
                    )}
                  </div>
                  <p className="mt-1 text-muted-foreground">{s.action}</p>
                  {activeTimerStep === s.step && s.timeMinutes > 0 && (
                    <div className="mt-4">
                      <TimerControls
                        seconds={s.timeMinutes * 60}
                        stepNumber={s.step}
                        stepLabel={s.action}
                        recipeTitle={plan.title}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          {plan.storageTips?.length > 0 && (
            <Card className="rounded-3xl border border-border/70 p-6">
              <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-bold"><Refrigerator className="h-4 w-4 text-primary" /> Conservación</h3>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {plan.storageTips.map((t, i) => <li key={i}>• {t}</li>)}
              </ul>
            </Card>
          )}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogMode === "single" ? "Añadir al planner" : "Añadir lote al planner"}</DialogTitle>
            <DialogDescription>Elige semana y preferencia.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Semana (lunes)</label>
              <Input type="date" value={dialogWeekStart} onChange={(e) => {
                const v = e.target.value || mealPlanService.weekStart();
                setDialogWeekStart(v);
                setDialogDate(v);
              }} />
            </div>

            {dialogMode === "single" && (
              <>
                <div>
                  <label className="text-xs text-muted-foreground">Día</label>
                  <Select value={dialogDate} onValueChange={setDialogDate}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {weekDays.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Comida</label>
                  <Select value={dialogSlot} onValueChange={(v) => setDialogSlot(v as MealSlotKey)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SLOT_OPTIONS.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div>
              <label className="text-xs text-muted-foreground">Si el hueco está ocupado</label>
              <Select value={conflictChoice} onValueChange={(v) => setConflictChoice(v as "replace" | "alt" | "cancel")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="replace">Sustituir</SelectItem>
                  <SelectItem value="alt">Segunda opción</SelectItem>
                  <SelectItem value="cancel">Saltar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={busy}>Cancelar</Button>
            {dialogMode === "single" ? (
              <Button onClick={handleAddSingle} disabled={busy} className="gradient-primary text-primary-foreground">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarPlus className="mr-2 h-4 w-4" />} Añadir
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => handleAddAll(false)} disabled={busy}>Añadir todo</Button>
                <Button onClick={() => handleAddAll(true)} disabled={busy} className="gradient-primary text-primary-foreground">
                  <Shuffle className="mr-2 h-4 w-4" /> Auto-distribuir
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
