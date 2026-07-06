import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Check, ChefHat, CircleDollarSign, CookingPot,
  ImagePlus, Leaf, Loader2, Refrigerator, Search, ShoppingBasket, Sparkles, Trash2, Users, Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Recipe } from "@/models/recipe";
import type { MealPlanData, MealSlotKey } from "@/services/mealPlanService";
import type { AppLanguage } from "@/models/language";
import { mealPlannerAIService } from "@/services/mealPlannerAIService";
import {
  buildPlanFromRecipes, defaultPlannerSetup, plannerSetupKey, type PlannerSetupDraft,
} from "./mealPlannerSetupModel";

const STORES = ["Mercadona", "Carrefour", "Lidl", "Aldi", "Costco", "Walmart", "Tesco", "Whole Foods", "Eroski", "Consum", "Otro"];
const BUDGETS = [30, 50, 75, 100, 150];
const GOALS = ["Fácil y rápido", "Alto en proteína", "Keto", "Pérdida de peso", "Fiesta", "Vegetariano", "Sin gluten", "Mediterránea", "Italiana", "Mexicana", "Asiática", "Meal Prep"];
const INGREDIENTS = ["Frutos secos", "Lactosa", "Gluten", "Huevos", "Marisco", "Pescado", "Picante", "Setas", "Cebolla", "Ajo", "Tomate", "Plátano"];
const APPLIANCES = ["Sartén", "Horno", "Arrocera", "Olla lenta", "Air Fryer", "Microondas", "Thermomix", "Parrilla", "Batidora", "Robot de cocina", "Cafetera"];
const MEALS: Array<{ id: MealSlotKey; label: string }> = [
  { id: "breakfast", label: "Desayuno" }, { id: "lunch", label: "Comida" },
  { id: "snack", label: "Snack" }, { id: "dinner", label: "Cena" },
];
const FRIDGE_CATEGORIES: Record<string, string[]> = {
  Verduras: ["Tomate", "Calabacín", "Zanahoria", "Cebolla", "Espinacas", "Pimiento"],
  Frutas: ["Manzana", "Plátano", "Limón", "Naranja", "Frutos rojos"],
  Proteínas: ["Huevos", "Pollo", "Pavo", "Tofu", "Atún", "Garbanzos"],
  Lácteos: ["Leche", "Yogur", "Queso", "Nata"],
  Cereales: ["Arroz", "Pasta", "Avena", "Pan", "Quinoa"],
  Especias: ["Pimentón", "Comino", "Orégano", "Curry", "Pimienta"],
  Salsas: ["Tomate frito", "Soja", "Pesto", "Mostaza"],
  Sobras: ["Arroz cocido", "Verduras asadas", "Pollo cocinado", "Pasta cocida"],
};
const STEP_TITLES = ["Tu supermercado", "Tu presupuesto", "El estilo de tu semana", "Ingredientes a evitar", "Tu nevera", "Personas en la mesa", "Momentos del día", "Tu cocina", "Revisa tu plan"];

function toggle(list: string[], item: string) {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

function Choice({ active, children, onClick, description }: { active: boolean; children: React.ReactNode; onClick: () => void; description?: string }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn(
      "group relative min-h-24 rounded-2xl border p-4 text-left transition-[transform,border-color,box-shadow,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      active ? "border-primary bg-primary/5 shadow-elegant" : "border-border bg-card hover:-translate-y-0.5 hover:border-primary/40",
    )}>
      <span className="block pr-7 font-bold">{children}</span>
      {description ? <span className="mt-1 block text-sm text-muted-foreground">{description}</span> : null}
      <span className={cn("absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full border", active ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
        {active ? <Check className="h-4 w-4" /> : null}
      </span>
    </button>
  );
}

export function MealPlannerSetup({ uid, weekStart, initialBudget, language, onComplete }: {
  uid: string; weekStart: string; initialBudget: number; language: AppLanguage;
  onComplete: (plan: MealPlanData, generatedRecipes: Recipe[], availableIngredients: string[]) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState({ completed: 0, total: 0 });
  const [generationError, setGenerationError] = useState("");
  const [customIngredient, setCustomIngredient] = useState("");
  const [fridgeQuery, setFridgeQuery] = useState("");
  const [fridgeCategory, setFridgeCategory] = useState("Verduras");
  const [recentlyAdded, setRecentlyAdded] = useState("");
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [photoAnalyzing, setPhotoAnalyzing] = useState(false);
  const [photoName, setPhotoName] = useState("");
  const [fridgeSuccess, setFridgeSuccess] = useState(false);
  const [draft, setDraft] = useState<PlannerSetupDraft>(() => {
    const fallback = { ...defaultPlannerSetup(), budget: initialBudget };
    try {
      const saved = localStorage.getItem(plannerSetupKey(uid));
      return saved ? { ...fallback, ...JSON.parse(saved) as PlannerSetupDraft } : fallback;
    } catch { return fallback; }
  });

  const update = (next: Partial<PlannerSetupDraft>) => {
    setDraft((current) => {
      const value = { ...current, ...next };
      localStorage.setItem(plannerSetupKey(uid), JSON.stringify(value));
      return value;
    });
  };
  const canContinue = step === 0 ? Boolean(draft.store) : step === 6 ? draft.meals.length > 0 : true;
  const estimates = useMemo(() => {
    const mealCount = draft.meals.length * 7;
    return { mealCount, dailyCost: draft.budget / 7, recipes: Math.min(mealCount, Math.max(4, Math.round(draft.budget / 4))) };
  }, [draft.budget, draft.meals.length]);

  const visibleFridgeIngredients = useMemo(() => {
    const query = fridgeQuery.trim().toLocaleLowerCase("es");
    const categoryItems = FRIDGE_CATEGORIES[fridgeCategory] ?? [];
    if (!query) return categoryItems;
    return Object.values(FRIDGE_CATEGORIES).flat().filter((item) => item.toLocaleLowerCase("es").includes(query));
  }, [fridgeCategory, fridgeQuery]);

  useEffect(() => {
    if (!recentlyAdded) return;
    const timeout = window.setTimeout(() => setRecentlyAdded(""), 650);
    return () => window.clearTimeout(timeout);
  }, [recentlyAdded]);

  const addAvailableIngredient = (ingredient: string) => {
    const clean = ingredient.trim();
    if (!clean || draft.availableIngredients.includes(clean)) return;
    update({ availableIngredients: [...draft.availableIngredients, clean] });
    setRecentlyAdded(clean);
    setFridgeQuery("");
  };

  const completeFridgeStep = () => {
    setFridgeSuccess(true);
    window.setTimeout(() => {
      setFridgeSuccess(false);
      setStep(5);
    }, reduceMotion ? 120 : 650);
  };

  const generate = async () => {
    setGenerating(true);
    setGenerationError("");
    setGenerationProgress({ completed: 0, total: Math.min(7, Math.max(1, draft.meals.length * 7)) });
    try {
      const generatedRecipes = await mealPlannerAIService.generateAndSave(uid, draft, language, (completed, total) => setGenerationProgress({ completed, total }));
      const plan = buildPlanFromRecipes(weekStart, draft, generatedRecipes);
      localStorage.setItem(`${plannerSetupKey(uid)}:complete`, "true");
      onComplete(plan, generatedRecipes, draft.availableIngredients);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "No se pudieron generar las recetas. Inténtalo de nuevo.");
      setGenerating(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
      <div className="grid min-h-[680px] lg:grid-cols-[210px_minmax(0,1fr)_260px]">
        <nav aria-label="Progreso del Meal Planner" className="border-b border-border bg-secondary/40 p-5 lg:border-b-0 lg:border-r">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Mise en place</p>
          <ol className="mt-5 hidden space-y-2 lg:block">
            {STEP_TITLES.map((title, index) => <li key={title} aria-current={index === step ? "step" : undefined} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm", index === step ? "bg-card font-bold text-foreground" : "text-muted-foreground")}><span className={cn("grid h-7 w-7 place-items-center rounded-full border text-xs", index <= step && "border-primary bg-primary text-primary-foreground")}>{index < step ? <Check className="h-3.5 w-3.5" /> : index + 1}</span>{title}</li>)}
          </ol>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-border lg:hidden"><div className="h-full bg-primary transition-[width]" style={{ width: `${((step + 1) / STEP_TITLES.length) * 100}%` }} /></div>
          <p className="mt-2 text-sm text-muted-foreground lg:hidden">Paso {step + 1} de {STEP_TITLES.length}</p>
        </nav>

        <div className="p-5 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -12 }} transition={{ duration: 0.22 }}>
              <div className="mb-7"><p className="text-sm font-bold text-primary">Paso {step + 1} de 8</p><h1 className="mt-1 text-3xl sm:text-4xl">{STEP_TITLES[step]}</h1><p className="mt-2 text-muted-foreground">Una decisión cada vez. Podrás editarlo todo antes de generar.</p></div>

              {step === 0 ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{STORES.map((store) => <Choice key={store} active={draft.store === store} onClick={() => update({ store })} description="Precios y formatos aproximados"><ShoppingBasket className="mb-3 h-6 w-6 text-primary" />{store}</Choice>)}</div> : null}
              {step === 1 ? <div><div className="grid gap-3 sm:grid-cols-5">{BUDGETS.map((budget) => <Choice key={budget} active={draft.budget === budget} onClick={() => update({ budget })}><CircleDollarSign className="mb-3 h-6 w-6 text-primary" />{budget} €</Choice>)}</div><label className="mt-6 block max-w-xs text-sm font-semibold">Presupuesto personalizado<Input className="mt-2" type="number" min={5} max={500} value={draft.budget} onChange={(event) => update({ budget: Math.min(500, Math.max(5, Number(event.target.value))) })} /></label></div> : null}
              {step === 2 ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{GOALS.map((goal) => <Choice key={goal} active={draft.goal === goal} onClick={() => update({ goal })} description="Adaptaremos selección y ritmo"><Sparkles className="mb-3 h-6 w-6 text-primary" />{goal}</Choice>)}</div> : null}
              {step === 3 ? <div><div className="relative mb-5"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Añadir ingrediente a evitar" className="pl-9" value={customIngredient} onChange={(event) => setCustomIngredient(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && customIngredient.trim()) { event.preventDefault(); update({ avoidedIngredients: [...new Set([...draft.avoidedIngredients, customIngredient.trim()])] }); setCustomIngredient(""); } }} placeholder="Busca o escribe un ingrediente y pulsa Enter" /></div><div className="flex flex-wrap gap-2">{INGREDIENTS.map((item) => <button type="button" key={item} aria-pressed={draft.avoidedIngredients.includes(item)} onClick={() => update({ avoidedIngredients: toggle(draft.avoidedIngredients, item) })} className={cn("rounded-full border px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", draft.avoidedIngredients.includes(item) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background")}>{item}</button>)}</div><p className="mt-5 rounded-xl border border-border bg-secondary/40 p-3 text-sm text-muted-foreground">Las alergias se excluirán del plan, pero la app no puede garantizar ausencia de trazas o contaminación cruzada.</p></div> : null}
              {step === 4 ? (
                <div className="space-y-6">
                  <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
                    <div className="relative overflow-hidden rounded-[1.75rem] border border-white/60 bg-card/80 p-2 shadow-elegant backdrop-blur-xl">
                      <div className="absolute inset-0 animate-soft-pulse bg-gradient-to-br from-primary/15 via-transparent to-accent/15" aria-hidden="true" />
                      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-gradient-to-br from-secondary to-background">
                        <div className="absolute inset-0 grid place-items-center text-primary" aria-hidden="true"><div className="grid h-36 w-24 place-items-center rounded-3xl border-2 border-primary/30 bg-card shadow-soft"><Refrigerator className="h-14 w-14" /></div></div>
                        {!reduceMotion && !videoFailed ? <video className={cn("relative h-full w-full object-cover transition-opacity duration-500", videoReady ? "opacity-100" : "opacity-0")} autoPlay loop muted playsInline preload="metadata" onCanPlay={() => setVideoReady(true)} onError={() => setVideoFailed(true)} aria-label="Animación de una nevera moderna abriéndose"><source src="/media/fridge-meal-planner.mp4" type="video/mp4" /></video> : null}
                        <AnimatePresence>{recentlyAdded ? <motion.div key={recentlyAdded} initial={{ opacity: 0, x: 120, y: 80, scale: 0.65 }} animate={{ opacity: 1, x: 0, y: 0, scale: 1.08 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: reduceMotion ? 0.1 : 0.55, ease: "easeOut" }} className="absolute inset-0 grid place-items-center"><span className="rounded-full border border-white/70 bg-card/90 px-4 py-2 font-bold text-primary shadow-elegant backdrop-blur">{recentlyAdded}</span></motion.div> : null}</AnimatePresence>
                        {fridgeSuccess ? <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center bg-card/75 backdrop-blur-sm"><motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="grid h-20 w-20 place-items-center rounded-full bg-accent text-accent-foreground shadow-elegant"><Check className="h-10 w-10" /></motion.div></motion.div> : null}
                      </div>
                    </div>
                    <div>
                      <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" value={fridgeQuery} onChange={(event) => setFridgeQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addAvailableIngredient(fridgeQuery); } }} placeholder="Busca o escribe un ingrediente" /></div>
                      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Categorías de ingredientes">{Object.keys(FRIDGE_CATEGORIES).map((category) => <button type="button" role="tab" aria-selected={fridgeCategory === category} key={category} onClick={() => setFridgeCategory(category)} className={cn("rounded-full border px-3 py-1.5 text-sm font-semibold", fridgeCategory === category ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>{category}</button>)}</div>
                      <motion.div key={`${fridgeCategory}:${fridgeQuery}`} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: reduceMotion ? 0 : 0.035 } } }} className="mt-4 flex flex-wrap gap-2">{visibleFridgeIngredients.map((ingredient) => <motion.button variants={{ hidden: { opacity: 0, y: 5 }, show: { opacity: 1, y: 0 } }} type="button" key={ingredient} disabled={draft.availableIngredients.includes(ingredient)} onClick={() => addAvailableIngredient(ingredient)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold disabled:border-accent/30 disabled:bg-accent/10 disabled:text-accent">{draft.availableIngredients.includes(ingredient) ? <Check className="mr-1 inline h-3.5 w-3.5" /> : <Plus className="mr-1 inline h-3.5 w-3.5" />}{ingredient}</motion.button>)}</motion.div>
                      {fridgeQuery.trim() && !visibleFridgeIngredients.some((item) => item.toLocaleLowerCase("es") === fridgeQuery.trim().toLocaleLowerCase("es")) ? <Button type="button" variant="outline" className="mt-4" onClick={() => addAvailableIngredient(fridgeQuery)}><Plus className="mr-2 h-4 w-4" />Añadir “{fridgeQuery.trim()}”</Button> : null}
                    </div>
                  </div>
                  <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center"><div><p className="mb-2 font-bold">Ingredientes añadidos</p><AnimatePresence initial={false}><div className="flex flex-wrap gap-2">{draft.availableIngredients.length ? draft.availableIngredients.map((ingredient) => <motion.span layout key={ingredient} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.72 }} className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-2 text-sm font-semibold"><Leaf className="h-4 w-4 text-accent" />{ingredient}<button type="button" aria-label={`Eliminar ${ingredient}`} onClick={() => update({ availableIngredients: draft.availableIngredients.filter((item) => item !== ingredient) })}><Trash2 className="h-3.5 w-3.5" /></button></motion.span>) : <p className="text-sm text-muted-foreground">Añade lo que quieras aprovechar. Este paso es opcional.</p>}</div></AnimatePresence></div><label className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-bold hover:border-primary/40"><ImagePlus className="mr-2 h-4 w-4" />Subir foto<input type="file" accept="image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; setPhotoName(file.name); setPhotoAnalyzing(true); window.setTimeout(() => setPhotoAnalyzing(false), 1300); }} /></label></div>
                  {photoAnalyzing ? <div role="status" className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3"><Loader2 className="h-5 w-5 animate-spin text-primary" /><span><span className="block font-bold">Analizando nevera…</span><span className="block text-sm text-muted-foreground">Preparando la foto para que confirmes los ingredientes.</span></span></div> : photoName ? <p className="rounded-xl border border-accent/25 bg-accent/10 p-3 text-sm"><span className="font-bold">Foto preparada: {photoName}.</span> Confirma los ingredientes manualmente; el reconocimiento automático no está conectado todavía.</p> : null}
                  <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Ahorro estimado</p><p className="text-2xl font-bold text-accent">≈ {(draft.availableIngredients.length * 1.25).toFixed(2)} €</p></div><div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Desperdicio evitado</p><p className="text-2xl font-bold text-accent">≈ {draft.availableIngredients.length * 180} g</p></div></div>
                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button type="button" variant="ghost" onClick={() => setStep(5)}>Saltar este paso</Button><Button type="button" className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={completeFridgeStep}>Usar estos ingredientes<ArrowRight className="ml-2 h-4 w-4" /></Button></div>
                </div>
              ) : null}
              {step === 5 ? <div className="mx-auto max-w-md text-center"><div className="mb-7 flex min-h-28 items-end justify-center gap-2" aria-hidden="true">{Array.from({ length: Math.min(draft.people, 8) }, (_, index) => <motion.span initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: index * 0.04 }} key={index} className="grid h-16 w-12 place-items-center rounded-t-full bg-primary/15 text-primary"><Users className="h-7 w-7" /></motion.span>)}</div><div className="flex items-center justify-center gap-4"><Button type="button" variant="outline" size="icon" aria-label="Una persona menos" onClick={() => update({ people: Math.max(1, draft.people - 1) })}>−</Button><output className="min-w-24 text-4xl font-bold">{draft.people}</output><Button type="button" variant="outline" size="icon" aria-label="Una persona más" onClick={() => update({ people: Math.min(20, draft.people + 1) })}>+</Button></div><p className="mt-3 text-muted-foreground">{draft.people === 1 ? "persona" : "personas"}</p></div> : null}
              {step === 6 ? <div className="grid gap-3 sm:grid-cols-2">{MEALS.map((meal) => <Choice key={meal.id} active={draft.meals.includes(meal.id)} onClick={() => update({ meals: toggle(draft.meals, meal.id) as MealSlotKey[] })} description="Activar o desactivar"><CookingPot className="mb-3 h-6 w-6 text-primary" />{meal.label}</Choice>)}</div> : null}
              {step === 7 ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{APPLIANCES.map((item) => <Choice key={item} active={draft.appliances.includes(item)} onClick={() => update({ appliances: toggle(draft.appliances, item) })}><Utensils className="mb-3 h-6 w-6 text-primary" />{item}</Choice>)}</div> : null}
              {step === 8 ? <div className="space-y-4"><div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-6"><div className="mb-5 flex items-center gap-3"><ChefHat className="h-8 w-8 text-primary" /><div><p className="font-bold">Tu semana, lista para cobrar vida</p><p className="text-sm text-muted-foreground">La IA creará recetas nuevas para estas preferencias.</p></div></div><dl className="grid gap-4 sm:grid-cols-2"><div><dt className="text-sm text-muted-foreground">Supermercado</dt><dd className="font-bold">{draft.store}</dd></div><div><dt className="text-sm text-muted-foreground">Presupuesto</dt><dd className="font-bold">{draft.budget} €</dd></div><div><dt className="text-sm text-muted-foreground">Personas</dt><dd className="font-bold">{draft.people}</dd></div><div><dt className="text-sm text-muted-foreground">Objetivo</dt><dd className="font-bold">{draft.goal}</dd></div><div><dt className="text-sm text-muted-foreground">Comidas</dt><dd className="font-bold">{estimates.mealCount} por semana</dd></div><div><dt className="text-sm text-muted-foreground">Coste diario</dt><dd className="font-bold">≈ {estimates.dailyCost.toFixed(2)} €</dd></div></dl>{draft.availableIngredients.length ? <div className="mt-5 border-t border-primary/15 pt-5"><p className="font-bold">Ingredientes que vamos a aprovechar</p><div className="mt-2 flex flex-wrap gap-2">{draft.availableIngredients.map((ingredient) => <span key={ingredient} className="rounded-full bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent">{ingredient}</span>)}</div><p className="mt-3 text-sm text-muted-foreground">Ahorro estimado ≈ {(draft.availableIngredients.length * 1.25).toFixed(2)} € · Desperdicio evitado ≈ {draft.availableIngredients.length * 180} g. La IA indicará en qué recetas se usan.</p></div> : null}</div>{generating ? <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4" role="status" aria-live="polite"><div className="flex items-center gap-3"><Loader2 className="h-5 w-5 animate-spin text-primary" /><div><p className="font-bold">Creando recetas con IA</p><p className="text-sm text-muted-foreground">{generationProgress.completed} de {generationProgress.total} listas</p></div></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary transition-[width]" style={{ width: `${generationProgress.total ? (generationProgress.completed / generationProgress.total) * 100 : 0}%` }} /></div></div> : null}{generationError ? <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{generationError}</p> : null}<Button className="h-14 w-full bg-primary text-lg font-bold text-primary-foreground shadow-elegant hover:bg-primary/90" disabled={generating} onClick={generate}>{generating ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Generando recetas…</> : <><Sparkles className="mr-2 h-5 w-5" />Generar mi Meal Plan con IA</>}</Button><p className="text-center text-sm text-muted-foreground">Se crearán hasta 7 recetas nuevas y se guardarán en tu cuenta.</p></div> : null}
            </motion.div>
          </AnimatePresence>

          {step !== 4 ? <div className="mt-8 flex gap-3 border-t border-border pt-5">{step > 0 ? <Button variant="outline" onClick={() => setStep((value) => value - 1)}><ArrowLeft className="mr-2 h-4 w-4" />Atrás</Button> : null}{step < 8 ? <Button disabled={!canContinue} className="ml-auto bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setStep((value) => value + 1)}>Continuar<ArrowRight className="ml-2 h-4 w-4" /></Button> : null}</div> : null}
        </div>

        <aside aria-label="Estimación del plan" className="border-t border-border bg-background/70 p-5 lg:border-l lg:border-t-0"><p className="font-bold">Estimación en vivo</p><div className="mt-5 space-y-3"><div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Comidas semanales</p><p className="mt-1 text-2xl font-bold">{estimates.mealCount}</p></div><div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Recetas posibles</p><p className="mt-1 text-2xl font-bold">≈ {estimates.recipes}</p></div><div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Coste diario</p><p className="mt-1 text-2xl font-bold">≈ {estimates.dailyCost.toFixed(2)} €</p></div></div><p className="mt-5 text-xs leading-5 text-muted-foreground">Las cifras son orientativas. Los precios reales dependen de tienda, región y disponibilidad.</p></aside>
      </div>
    </section>
  );
}
