import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  ChefHat,
  Loader2,
  Minus,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Utensils,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/PageHeader";
import { AIGenerationPanel } from "@/components/AIGenerationPanel";
import { MeasurementUnitSelector } from "@/components/MeasurementUnitSelector";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { Seo } from "@/components/Seo";
import { analyticsService } from "@/services/analyticsService";
import { useTranslation } from "@/i18n/LanguageProvider";
import { localizeDomainLabel } from "@/i18n/domainLabels";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { useInvalidateUsage, useUsageLimits } from "@/features/freemium/useUsageLimits";
import { useAuthStore } from "@/features/auth/authStore";
import { COMMON_TOOLS, DIETARY_PRESETS } from "@/core/constants";
import { cn } from "@/lib/utils";
import { useRecipeStore } from "../recipe-view/recipeStore";
import { recipeGeneratorSchema, type RecipeGeneratorForm, type RecipeGeneratorParsed } from "./recipeGeneratorSchema";
import { useRecipeGenerator } from "./useRecipeGenerator";
import { tutorialRecipeCache } from "@/features/onboarding/tutorialRecipeCache";
import { useFridgeInventory } from "@/hooks/useFridgeInventory";
import { formatInventoryForRecipe } from "@/models/fridgeInventory";

const RECIPE_IDEAS = [
  { ingredient: "Pollo", dish: "curry cremoso" },
  { ingredient: "Garbanzos", dish: "ensalada templada" },
  { ingredient: "Salmon", dish: "bowl con arroz" },
  { ingredient: "Calabacin", dish: "pasta ligera" },
  { ingredient: "Lentejas", dish: "guiso rapido" },
];

export default function RecipeGeneratorPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const generator = useRecipeGenerator();
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const fridgeInventory = useFridgeInventory(user?.uid);
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [tutorialGenerating, setTutorialGenerating] = useState(false);
  const submittingRef = useRef(false);
  const isTutorial = searchParams.get("tutorial") === "recipe";
  const { language, text } = useTranslation();

  const form = useForm<RecipeGeneratorForm>({
    resolver: zodResolver(recipeGeneratorSchema),
    defaultValues: {
      mainIngredient: "",
      desiredDish: "",
      recipeDetails: "",
      supermarket: "",
      servings: 2,
      measurementUnit: "grams",
      availableTools: [],
      unavailableTools: [],
      avoidedTools: [...COMMON_TOOLS],
      dietaryRestrictions: [],
      availableIngredients: [],
      prioritizeFridge: true,
      mode: "classic",
    },
  });
  const desiredDishValue = form.watch("desiredDish") ?? "";
  const tutorialDishReady = desiredDishValue
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .includes("arroz con pollo");

  useEffect(() => {
    if (!profile) return;
    const prefs = profile.preferences;
    const currentTools = form.getValues("availableTools") ?? [];
    const currentUnavailableTools = form.getValues("unavailableTools") ?? [];
    const currentDiet = form.getValues("dietaryRestrictions") ?? [];

    if (currentTools.length === 0 && prefs.tools.length > 0) {
      form.setValue("availableTools", prefs.tools);
      form.setValue("avoidedTools", COMMON_TOOLS.filter((tool) => !prefs.tools.includes(tool)));
    } else if (currentTools.length === 0 && currentUnavailableTools.length === 0) {
      form.setValue("avoidedTools", [...COMMON_TOOLS]);
    }

    if (currentDiet.length === 0) {
      const merged = [
        ...prefs.dietPresets,
        ...prefs.intolerances.map((item) => `Sin ${item.toLowerCase()}`),
        `Nivel de cocina: ${prefs.cookingLevel === "nivel_cero" ? "nivel cero con explicaciones básicas" : prefs.cookingLevel}`,
        `Presupuesto semanal aproximado: ${prefs.weeklyBudgetEuros} euros`,
        ...(prefs.studentMode ? ["Modo estudiante: barato, rápido, pocos utensilios y lista de compra optimizada, sin sugerir plan semanal"] : []),
      ];
      if (merged.length > 0) form.setValue("dietaryRestrictions", merged);
    }
  }, [profile, form]);

  useEffect(() => {
    if (!isTutorial) return;
    form.setValue("desiredDish", "", { shouldDirty: false });
    form.setValue("mainIngredient", "", { shouldDirty: false });
    form.setValue("recipeDetails", "", { shouldDirty: false });
    form.setValue("supermarket", "", { shouldDirty: false });
    form.setValue("servings", 2, { shouldDirty: true });
  }, [form, isTutorial]);

  const toggleArray = (field: "availableTools" | "dietaryRestrictions", value: string) => {
    const current = form.getValues(field) ?? [];
    form.setValue(field, current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const cycleToolState = (tool: string) => {
    const availableTools = form.getValues("availableTools") ?? [];
    const unavailableTools = form.getValues("unavailableTools") ?? [];
    const avoidedTools = form.getValues("avoidedTools") ?? [];

    if (availableTools.includes(tool)) {
      form.setValue("availableTools", availableTools.filter((item) => item !== tool), { shouldDirty: true });
      form.setValue("unavailableTools", [...unavailableTools.filter((item) => item !== tool), tool], { shouldDirty: true });
      form.setValue("avoidedTools", avoidedTools.filter((item) => item !== tool), { shouldDirty: true });
      return;
    }

    if (unavailableTools.includes(tool)) {
      form.setValue("availableTools", availableTools.filter((item) => item !== tool), { shouldDirty: true });
      form.setValue("unavailableTools", unavailableTools.filter((item) => item !== tool), { shouldDirty: true });
      form.setValue("avoidedTools", [...avoidedTools.filter((item) => item !== tool), tool], { shouldDirty: true });
      return;
    }

    form.setValue("availableTools", [...availableTools.filter((item) => item !== tool), tool], { shouldDirty: true });
    form.setValue("unavailableTools", unavailableTools.filter((item) => item !== tool), { shouldDirty: true });
    form.setValue("avoidedTools", avoidedTools.filter((item) => item !== tool), { shouldDirty: true });
  };

  const applyIdea = (idea: { ingredient: string; dish: string }) => {
    form.setValue("mainIngredient", idea.ingredient, { shouldDirty: true });
    form.setValue("desiredDish", idea.dish, { shouldDirty: true });
  };

  const surpriseMe = () => {
    const idea = RECIPE_IDEAS[Math.floor(Math.random() * RECIPE_IDEAS.length)];
    applyIdea(idea);
    toast.info(text("Idea added to the form", "Idea cargada en el formulario"));
  };

  const onSubmit = async (raw: RecipeGeneratorForm) => {
    if (submittingRef.current || generator.isPending || tutorialGenerating) return;
    submittingRef.current = true;

    let data: RecipeGeneratorParsed;
    try {
      data = recipeGeneratorSchema.parse(raw) as RecipeGeneratorParsed;
    } catch {
      submittingRef.current = false;
      toast.error(text("Review the recipe fields.", "Revisa los campos de la receta."));
      return;
    }

    if (!data.mainIngredient.trim() && !data.desiredDish.trim()) {
      submittingRef.current = false;
      toast.error(text("Enter at least a main ingredient or desired dish.", "Indica al menos un ingrediente principal o un plato deseado."));
      return;
    }

    if (isTutorial) {
      if (!tutorialDishReady) {
        submittingRef.current = false;
        toast.info(text("Type chicken and rice to continue the tutorial.", "Escribe arroz con pollo para continuar el tutorial."));
        return;
      }
      setTutorialGenerating(true);
      try {
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        const recipe = tutorialRecipeCache.getArrozConPollo();
        setRecipe(recipe);
        if (user) {
          localStorage.setItem(`notcooked-import-tutorial-pending-${user.uid}`, "true");
        }
        setSearchParams({}, { replace: true });
        toast.success(text("Tutorial recipe loaded. Opening cooking mode.", "Receta de tutorial cargada. Abrimos el modo cocinar."));
        navigate("/cook");
      } catch {
        toast.error(text("Could not load the tutorial recipe", "No se pudo cargar la receta del tutorial"));
      } finally {
        setTutorialGenerating(false);
        submittingRef.current = false;
      }
      return;
    }

    if (!usage.canGenerate) {
      submittingRef.current = false;
      setPremiumOpen(true);
      return;
    }

    try {
      const prioritizeFridge = data.prioritizeFridge !== false;
      const availableIngredients = prioritizeFridge
        ? formatInventoryForRecipe(fridgeInventory.data ?? [])
        : [];
      const recipe = await generator.mutateAsync({
        ...data,
        availableIngredients,
        prioritizeFridge,
        language: profile?.preferences.preferredLanguage ?? "en",
      });
      analyticsService.capture("recipe_generated", {
        language: profile?.preferences.preferredLanguage ?? "en",
        recipe_type: data.mode,
        user_state: usage.isPremium ? "premium" : "free",
      });
      if (user && !usage.isPremium) invalidateUsage();
      setRecipe(recipe);
      toast.success(recipe.imageUrl ? text("Recipe and image generated", "Receta e imagen generadas") : text("Recipe generated", "Receta generada"));
      navigate("/recipe");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not generate the recipe", "No se pudo generar la receta"));
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div>
      <Seo
        title={text("Generate an AI recipe - NotCooked", "Generar receta con IA - NotCooked")}
        description={text("Create personalized AI recipes from your ingredients, tools, servings and dietary needs.", "Crea recetas personalizadas con IA según tus ingredientes, utensilios, raciones y restricciones alimentarias.")}
        path="/generate"
        noIndex
      />
      <PageHeader
        title={isTutorial ? text("Tutorial: generate a recipe", "Tutorial: generar una receta") : text("Generate an AI recipe", "Generar receta con IA")}
        subtitle={isTutorial ? text("Learn with the real interface. Enter the dish, review servings and load the cached tutorial recipe.", "Aprende usando la interfaz real. Escribe el plato, revisa las raciones y genera una receta preparada desde cache.") : text("Ask for a specific dish or start with an ingredient. Fill in at least one field and NotCooked generates the recipe.", "Pide un plato concreto o empieza desde un ingrediente. Rellena al menos uno y NotCooked genera la receta.")}
        actions={
          <Button type="button" variant="outline" onClick={surpriseMe} disabled={generator.isPending || tutorialGenerating || isTutorial}>
            <Shuffle className="mr-2 h-4 w-4" />
            {text("Surprise me", "Sorpréndeme")}
          </Button>
        }
      />

      <div className="mb-6 max-w-md">
        <UsageStatusCard />
      </div>

      {isTutorial ? (
        <div className="tutorial-guide-panel mb-6 rounded-2xl border border-primary/30 bg-card p-4 shadow-soft sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-extrabold">{text("Guided tutorial", "Tutorial guiado")}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {text("Follow the orange focus. First type chicken and rice, then press the highlighted button. This uses a cached tutorial recipe.", "Sigue el foco naranja. Primero escribe arroz con pollo, luego pulsa el botón iluminado. No se llama a la IA: la receta sale del cache del tutorial.")}
              </p>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-3 lg:min-w-[430px]">
              <span className={cn("rounded-full border px-3 py-2 font-bold", !tutorialDishReady ? "border-primary bg-primary text-primary-foreground" : "border-accent bg-accent/10 text-accent")}>
                {text("1. Type chicken and rice", "1. Escribe arroz con pollo")}
              </span>
              <span className={cn("rounded-full border px-3 py-2 font-bold", tutorialDishReady ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground")}>
                {text("2. Review 2 servings", "2. Revisa 2 raciones")}
              </span>
              <span className={cn("rounded-full border px-3 py-2 font-bold", tutorialDishReady ? "border-primary bg-primary text-primary-foreground tutorial-button-glow" : "border-border bg-muted text-muted-foreground")}>
                {text("3. Generate", "3. Genera")}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {!isTutorial ? (
          <SectionCard title={text("Use what is in my fridge", "Usar lo que tengo en mi nevera")} icon={<ChefHat className="h-5 w-5" />}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-2xl">
                <p className="font-bold">{text("Prioritize my saved inventory", "Priorizar mi inventario guardado")}</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {text(
                    `Enabled by default. NotCooked will use your fridge as much as possible${(fridgeInventory.data?.length ?? 0) > 0 ? ` (${fridgeInventory.data?.length} saved items)` : ""} and only add essential purchases.`,
                    `Activado por defecto. NotCooked usará tu nevera todo lo posible${(fridgeInventory.data?.length ?? 0) > 0 ? ` (${fridgeInventory.data?.length} ingredientes guardados)` : ""} y solo añadirá compras imprescindibles.`,
                  )}
                </p>
                {(fridgeInventory.data?.length ?? 0) === 0 ? (
                  <button type="button" onClick={() => navigate("/fridge")} className="mt-2 text-sm font-bold text-primary underline underline-offset-4">
                    {text("Add ingredients to my fridge", "Añadir ingredientes a mi nevera")}
                  </button>
                ) : null}
              </div>
              <Controller
                control={form.control}
                name="prioritizeFridge"
                render={({ field }) => (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold">{field.value !== false ? text("On", "Activado") : text("Off", "Desactivado")}</span>
                    <Switch
                      checked={field.value !== false}
                      onCheckedChange={field.onChange}
                      aria-label={text("Prioritize fridge ingredients", "Priorizar ingredientes de la nevera")}
                    />
                  </div>
                )}
              />
            </div>
          </SectionCard>
        ) : null}
        <SectionCard title={text("Choose how to start", "Elige cómo quieres empezar")} icon={<Sparkles className="h-5 w-5" />}>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className={cn("relative border-y border-primary/25 bg-primary/5 py-4 sm:border sm:p-4", isTutorial && !tutorialDishReady && "tutorial-spotlight")}>
              {isTutorial && !tutorialDishReady ? (
                <div className="tutorial-callout mb-4 rounded-2xl border border-primary/30 bg-card px-4 py-3 text-sm shadow-elegant">
                  <p className="font-extrabold text-primary">{text("Enter the exact dish", "Escribe el plato exacto")}</p>
                  <p className="mt-1 text-muted-foreground">{text("Type chicken and rice in this field to unlock the next step.", "Teclea arroz con pollo en este campo para desbloquear el siguiente paso.")}</p>
                </div>
              ) : null}
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-elegant">
                  <Search className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-bold">{text("I want a specific recipe", "Quiero una receta específica")}</p>
                  <p className="text-sm leading-5 text-muted-foreground">{text("Enter the dish: curry, risotto, ramen, omelette...", "Escribe el plato: curry, risotto, ramen, tortilla...")}</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="desiredDish">{text("Desired dish (optional)", "Plato deseado (opcional)")}</Label>
                <Input
                  id="desiredDish"
                  placeholder={isTutorial ? text("Type: chicken and rice", "Escribe: arroz con pollo") : text("E.g. lemon risotto, creamy curry...", "Ej. risotto de limón, curry cremoso...")}
                  autoFocus={isTutorial}
                  className={cn(isTutorial && !tutorialDishReady && "border-primary bg-primary/5 text-lg font-extrabold shadow-elegant")}
                  {...form.register("desiredDish")}
                />
              </div>
            </div>

            <div className={cn("border-y border-border bg-background py-4 sm:border sm:p-4", isTutorial && "ring-2 ring-primary/20 ring-offset-2 ring-offset-background")}>
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Utensils className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-bold">{text("I have a main ingredient", "Tengo un ingrediente principal")}</p>
                  <p className="text-sm leading-5 text-muted-foreground">{text("AI builds a recipe around what you already have.", "La IA propone una receta alrededor de lo que ya tienes.")}</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mainIngredient">{text("Main ingredient (optional)", "Ingrediente principal (opcional)")}</Label>
                <Input id="mainIngredient" placeholder={text("E.g. chicken, lentils, salmon...", "Ej. pollo, lentejas, salmón...")} {...form.register("mainIngredient")} />
              </div>
            </div>
          </div>

          <p className="mt-4 border-y border-border/80 bg-secondary/70 px-4 py-3 text-sm font-semibold text-muted-foreground">
            {text("You can use one or both fields. AI creates the recipe and then opens it in the recipe view.", "Puedes usar uno o ambos campos. La generación sigue funcionando igual: la IA crea la receta y después la abre en la vista de receta.")}
          </p>

          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="recipeDetails">{text("Details to refine the recipe", "Detalles para afinar la receta")}</Label>
              <span className="text-xs font-semibold text-muted-foreground">
                {(form.watch("recipeDetails") ?? "").length}/360
              </span>
            </div>
            <Textarea
              id="recipeDetails"
              maxLength={360}
              placeholder={text("Add culinary details: texture, tools, style, presentation, visible ingredients, difficulty...", "Añade detalles culinarios: textura, utensilios, estilo, presentación, ingredientes visibles, nivel de dificultad...")}
              className="min-h-[92px] resize-none bg-background text-foreground placeholder:text-muted-foreground"
              {...form.register("recipeDetails")}
            />
            {form.formState.errors.recipeDetails ? (
              <p className="text-sm text-destructive">{form.formState.errors.recipeDetails.message}</p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {text("E.g. with Thermomix, Dolce Gusto level 3, creamier, no frying or simple presentation.", "Ej. con Thermomix, cafetera Dolce Gusto nivel 3, más cremoso, sin freír o presentación sencilla.")}
              </p>
            )}
          </div>

          <div className="mt-5 space-y-2">
            <Label htmlFor="supermarket">{text("Supermarket", "Supermercado")}</Label>
            <Input
              id="supermarket"
              list="notcooked-supermarkets"
              maxLength={120}
              placeholder={text("Any supermarket", "Cualquier supermercado")}
              {...form.register("supermarket")}
            />
            <datalist id="notcooked-supermarkets">
              <option value={text("Any supermarket", "Cualquier supermercado")} />
              <option value="Mercadona" />
              <option value="Carrefour" />
              <option value="Lidl" />
              <option value="Aldi" />
              <option value="DIA" />
            </datalist>
            <p className="text-sm text-muted-foreground">
              {text(
                "We will prioritize common ingredients and suggest generic alternatives. Availability and prices are not guaranteed.",
                "Priorizaremos ingredientes habituales y propondremos alternativas genéricas. No garantizamos disponibilidad ni precios.",
              )}
            </p>
          </div>

          <div className="mt-5">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold">
              <Wand2 className="h-4 w-4 text-primary" />
              {text("Quick ideas", "Ideas rápidas")}
            </p>
            <div className="flex flex-wrap gap-2">
              {RECIPE_IDEAS.map((idea) => {
                const dishLabel = idea.dish === "curry cremoso"
                  ? text("creamy curry", "curry cremoso")
                  : idea.dish === "bowl con arroz"
                    ? text("rice bowl", "bowl con arroz")
                    : idea.dish === "pasta ligera"
                      ? text("light pasta", "pasta ligera")
                      : text("quick stew", "guiso rápido");
                return (
                  <button
                    key={`${idea.ingredient}-${idea.dish}`}
                    type="button"
                    onClick={() => applyIdea(idea)}
                    className="motion-chip rounded-full border border-border bg-card px-3 py-1.5 text-sm font-semibold hover:border-primary/50 hover:bg-secondary/70 hover:text-foreground"
                  >
                    {localizeDomainLabel(idea.ingredient, language)} + {dishLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <Label>{text("Servings", "Raciones")}</Label>
            <Controller
              control={form.control}
              name="servings"
              render={({ field }) => (
                <div className="flex items-center gap-3">
                  <Button aria-label={text("Decrease servings", "Disminuir raciones")} type="button" variant="outline" size="icon" onClick={() => field.onChange(Math.max(1, field.value - 1))}>
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[3rem] text-center text-2xl font-extrabold tabular-nums">{field.value}</span>
                  <Button aria-label={text("Increase servings", "Aumentar raciones")} type="button" variant="outline" size="icon" onClick={() => field.onChange(Math.min(20, field.value + 1))}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              )}
            />
          </div>

          <div className="mt-5">
            <Controller
              control={form.control}
              name="measurementUnit"
              render={({ field }) => (
                <MeasurementUnitSelector
                  idPrefix="generator-measurement"
                  value={field.value ?? "grams"}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        </SectionCard>

        <SectionCard title={text("Kitchen tools", "Utensilios de cocina")} icon={<ChefHat className="h-5 w-5" />}>
          <div className="mb-4 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700">{text("Green: available and preferred", "Verde: lo tengo y quiero usarlo")}</span>
            <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-red-700">{text("Red: unavailable", "Rojo: no lo tengo")}</span>
            <span className="rounded-full border border-border bg-muted px-3 py-1">{text("Gray: allowed, but best avoided", "Gris: se puede usar, pero mejor evitarlo")}</span>
          </div>
          <Controller
            control={form.control}
            name="availableTools"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {COMMON_TOOLS.map((tool) => {
                  const available = field.value.includes(tool);
                  const unavailable = (form.watch("unavailableTools") ?? []).includes(tool);
                  return (
                    <button
                      type="button"
                      key={tool}
                      onClick={() => cycleToolState(tool)}
                      aria-pressed={available || unavailable}
                      className={cn(
                        "motion-chip rounded-full border px-4 py-2 text-sm font-semibold",
                        available && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700",
                        unavailable && "border-red-600 bg-red-600 text-white hover:bg-red-700",
                        !available && !unavailable && "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
                      )}
                    >
                      {localizeDomainLabel(tool, language)}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </SectionCard>

        <SectionCard title={text("Dietary restrictions", "Restricciones alimentarias")} icon={<CheckCircle2 className="h-5 w-5" />}>
          <Controller
            control={form.control}
            name="dietaryRestrictions"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {DIETARY_PRESETS.map((diet) => {
                  const active = field.value.includes(diet);
                  return (
                    <button
                      type="button"
                      key={diet}
                      onClick={() => toggleArray("dietaryRestrictions", diet)}
                      className={cn(
                        "motion-chip inline-flex items-center rounded-full border px-4 py-2 text-sm font-semibold",
                        active
                          ? "border-accent bg-accent text-accent-foreground shadow-elegant"
                          : "border-border bg-card hover:border-accent/50"
                      )}
                    >
                      {active && <CheckCircle2 className="mr-1.5 h-4 w-4" />}
                      {localizeDomainLabel(diet, language)}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </SectionCard>

        {(generator.isPending || tutorialGenerating) && (
          <AIGenerationPanel
            title={isTutorial ? text("Loading sample recipe", "Cargando receta de ejemplo") : text("AI is composing your recipe", "La IA está componiendo tu receta")}
            description={isTutorial ? text("Simulating generation and loading the cached tutorial recipe.", "Simulando la generación y recuperando arroz con pollo desde el cache del tutorial.") : text("Analyzing ingredients, servings, techniques, timing and nutrition.", "Analizando ingredientes, raciones, técnicas, tiempos y nutrición.")}
            steps={[text("Ingredients", "Ingredientes"), text("Steps", "Pasos"), text("Nutrition", "Nutrición")]}
          />
        )}

        <div className="flex justify-end">
          <div className="relative">
            {isTutorial && tutorialDishReady && !tutorialGenerating ? (
              <div className="tutorial-callout mb-3 rounded-2xl border border-primary/30 bg-card px-4 py-3 text-sm shadow-elegant">
                <p className="font-extrabold text-primary">{text("Now press here", "Ahora pulsa aquí")}</p>
                <p className="mt-1 text-muted-foreground">{text("We will simulate generation and open the tutorial recipe.", "Simularemos la generación y abriremos la receta fija del tutorial.")}</p>
              </div>
            ) : null}
            <PremiumButton
              type="submit"
              size="lg"
              disabled={generator.isPending || tutorialGenerating || (!isTutorial && usage.loading)}
              className={cn("min-w-[210px]", isTutorial && tutorialDishReady && "tutorial-button-glow")}
            >
              {generator.isPending || tutorialGenerating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {text("Generating...", "Generando...")}
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-5 w-5" />
                  {isTutorial ? text("Generate chicken and rice", "Generar arroz con pollo") : text("Generate recipe", "Generar receta")}
                </>
              )}
            </PremiumButton>
          </div>
        </div>
      </form>

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title={text("You reached the free daily limit", "Has alcanzado el límite diario gratuito")}
        description={text(`Free users can generate ${usage.recipesLimit} recipes per day. Go Premium for unlimited recipes.`, `Como usuario gratuito puedes generar ${usage.recipesLimit} recetas al día. Hazte Premium para generar sin límites.`)}
      />
    </div>
  );
}
