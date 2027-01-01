import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, CalendarDays, Trash2, Plus, ShoppingBasket } from "lucide-react";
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
import {
  SupermarketCartLane,
  readStoredSupermarket,
  type SupermarketOption,
} from "@/components/three/SupermarketCartLane";
import { cn } from "@/lib/utils";

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const SLOTS = [
  { key: "breakfast" as const, label: "Desayuno" },
  { key: "lunch" as const, label: "Comida" },
  { key: "dinner" as const, label: "Cena" },
  { key: "snack" as const, label: "Snack" },
];

function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export default function MealPlannerPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [weekStart, setWeekStart] = useState<string>(mealPlanService.weekStart());
  const [plan, setPlan] = useState<MealPlanData>({ days: {} });
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeDay, setActiveDay] = useState<string>("all");
  const [supermarketId, setSupermarketId] = useState<string>(() => readStoredSupermarket());

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      mealPlanService.getWeek(user.uid, weekStart),
      recipeRepository.list(user.uid),
    ])
      .then(([p, r]) => { setPlan(p); setRecipes(r); })
      .catch(() => toast.error("No se pudo cargar el planner"))
      .finally(() => setLoading(false));
  }, [user, weekStart]);

  const dayList = useMemo(() => DAYS.map((d, i) => ({ label: d, iso: addDays(weekStart, i) })), [weekStart]);

  const plannedCount = useMemo(() => {
    let total = 0;
    for (const day of dayList) {
      const slots = plan.days[day.iso];
      if (!slots) continue;
      for (const s of SLOTS) {
        if (slots[s.key]?.recipeId) total += 1;
      }
    }
    return total;
  }, [dayList, plan]);

  const visibleDays = useMemo(
    () => (activeDay === "all" ? dayList : dayList.filter((d) => d.iso === activeDay)),
    [activeDay, dayList],
  );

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
      toast.success("Planner guardado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al guardar");
    } finally { setSaving(false); }
  };

  const generateWeeklyShoppingList = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await mealPlanService.upsertWeek(user.uid, weekStart, plan);
      const id = await shoppingListService.createFromWeek(user.uid, weekStart);
      toast.success("Lista de la compra generada a partir de tu plan semanal.");
      navigate(`/shopping-list?list=${id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar la lista semanal");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Seo title="Meal planner — NotCooked" description="Planifica la semana con tus recetas guardadas: organiza comidas y cenas en un calendario." path="/planner" noIndex />
      <PageHeader
        title="Meal planner semanal"
        subtitle="Organiza tus comidas de la semana con tus recetas guardadas."
        actions={
          <>
            <Button variant="outline" onClick={() => setWeekStart(addDays(weekStart, -7))}>← Semana anterior</Button>
            <Button variant="outline" onClick={() => setWeekStart(addDays(weekStart, 7))}>Semana siguiente →</Button>
            <Button onClick={save} disabled={saving || loading} className="gradient-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Guardar
            </Button>
            <Button variant="outline" onClick={generateWeeklyShoppingList} disabled={saving || loading}>
              <ShoppingBasket className="mr-2 h-4 w-4" />
              Generar lista semanal
            </Button>
          </>
        }
      />

      <div className="space-y-6">
        <SupermarketCartLane
          value={supermarketId}
          onChange={(store: SupermarketOption) => {
            setSupermarketId(store.id);
            toast.success(`Tu compra semanal irá a ${store.name}`);
          }}
        />

        <SectionCard
          title={`Semana del ${weekStart}`}
          icon={<CalendarDays className="h-5 w-5" />}
          actions={
            <span className="inline-flex items-center rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold text-primary tabular-nums">
              {plannedCount} comidas planificadas
            </span>
          }
        >
          {!loading && recipes.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveDay("all")}
                className={cn(
                  "rounded-full border-2 px-3 py-1 text-xs font-bold transition-all",
                  activeDay === "all"
                    ? "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_hsl(var(--primary-deep))]"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40",
                )}
              >
                Toda la semana
              </button>
              {dayList.map((d) => {
                const count = SLOTS.filter((s) => plan.days[d.iso]?.[s.key]?.recipeId).length;
                const isSelected = activeDay === d.iso;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setActiveDay(d.iso)}
                    className={cn(
                      "rounded-full border-2 px-3 py-1 text-xs font-bold transition-all",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_hsl(var(--primary-deep))]"
                        : count > 0
                          ? "border-accent/50 bg-accent/10 text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40",
                    )}
                  >
                    {d.label.slice(0, 3)} {count > 0 ? `(${count})` : ""}
                  </button>
                );
              })}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando…
            </div>
          ) : recipes.length === 0 ? (
            <p className="text-muted-foreground">
              Aún no tienes recetas guardadas. Guarda recetas primero para poder añadirlas al planner.
            </p>
          ) : (
            <div className={cn("grid gap-4", visibleDays.length === 1 ? "max-w-xl" : "md:grid-cols-2 lg:grid-cols-3")}>
              {visibleDays.map((d) => (
                <div key={d.iso} className="rounded-3xl border-2 border-border bg-card p-4 transition-all hover:border-primary/40">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="font-display text-base font-bold">{d.label}</p>
                    <p className="text-xs font-semibold text-muted-foreground tabular-nums">{d.iso}</p>
                  </div>
                  {SLOTS.map((s) => {
                    const value = plan.days[d.iso]?.[s.key]?.recipeId ?? "";
                    return (
                      <div key={s.key} className="mb-3">
                        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{s.label}</p>
                        <div className="flex items-center gap-2">
                          <Select value={value || undefined} onValueChange={(v) => setSlot(d.iso, s.key, v)}>
                            <SelectTrigger className="flex-1 rounded-xl"><SelectValue placeholder="Elige una receta…" /></SelectTrigger>
                            <SelectContent>
                              {recipes.filter((r) => r.id).map((r) => (
                                <SelectItem key={r.id!} value={r.id!}>{r.title}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {value && (
                            <Button variant="ghost" size="icon" onClick={() => setSlot(d.iso, s.key, null)} aria-label="Quitar">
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
    </div>
  );
}
