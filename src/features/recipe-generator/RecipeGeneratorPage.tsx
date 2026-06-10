import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { PageHeader } from "@/components/PageHeader";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { Seo } from "@/components/Seo";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { useInvalidateUsage, useUsageLimits } from "@/features/freemium/useUsageLimits";
import { useAuthStore } from "@/features/auth/authStore";
import { COMMON_TOOLS, DIETARY_PRESETS } from "@/core/constants";
import { cn } from "@/lib/utils";
import { useRecipeStore } from "../recipe-view/recipeStore";
import { recipeGeneratorSchema, type RecipeGeneratorForm, type RecipeGeneratorParsed } from "./recipeGeneratorSchema";
import { useRecipeGenerator } from "./useRecipeGenerator";

const RECIPE_IDEAS = [
  { ingredient: "Pollo", dish: "curry cremoso" },
  { ingredient: "Garbanzos", dish: "ensalada templada" },
  { ingredient: "Salmon", dish: "bowl con arroz" },
  { ingredient: "Calabacin", dish: "pasta ligera" },
  { ingredient: "Lentejas", dish: "guiso rapido" },
];

export default function RecipeGeneratorPage() {
  const navigate = useNavigate();
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const generator = useRecipeGenerator();
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const [premiumOpen, setPremiumOpen] = useState(false);

  const form = useForm<RecipeGeneratorForm>({
    resolver: zodResolver(recipeGeneratorSchema),
    defaultValues: {
      mainIngredient: "",
      desiredDish: "",
      servings: 2,
      availableTools: [],
      dietaryRestrictions: [],
      availableIngredients: [],
      mode: "classic",
    },
  });

  useEffect(() => {
    if (!profile) return;
    const prefs = profile.preferences;
    const currentTools = form.getValues("availableTools") ?? [];
    const currentDiet = form.getValues("dietaryRestrictions") ?? [];

    if (currentTools.length === 0 && prefs.tools.length > 0) {
      form.setValue("availableTools", prefs.tools);
    }

    if (currentDiet.length === 0) {
      const merged = [
        ...prefs.dietPresets,
        ...prefs.intolerances.map((item) => `Sin ${item.toLowerCase()}`),
      ];
      if (merged.length > 0) form.setValue("dietaryRestrictions", merged);
    }
  }, [profile, form]);

  const toggleArray = (field: "availableTools" | "dietaryRestrictions", value: string) => {
    const current = form.getValues(field) ?? [];
    form.setValue(field, current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const applyIdea = (idea: { ingredient: string; dish: string }) => {
    form.setValue("mainIngredient", idea.ingredient, { shouldDirty: true });
    form.setValue("desiredDish", idea.dish, { shouldDirty: true });
  };

  const surpriseMe = () => {
    const idea = RECIPE_IDEAS[Math.floor(Math.random() * RECIPE_IDEAS.length)];
    applyIdea(idea);
    toast.info("Idea cargada en el formulario");
  };

  const onSubmit = async (raw: RecipeGeneratorForm) => {
    const data = recipeGeneratorSchema.parse(raw) as RecipeGeneratorParsed;
    if (!data.mainIngredient.trim() && !data.desiredDish.trim()) {
      toast.error("Indica al menos un ingrediente principal o un plato deseado.");
      return;
    }

    if (!usage.canGenerate) {
      setPremiumOpen(true);
      return;
    }

    try {
      const recipe = await generator.mutateAsync(data);
      if (user && !usage.isPremium) invalidateUsage();
      setRecipe(recipe);
      toast.success(recipe.imageUrl ? "Receta e imagen generadas" : "Receta generada");
      navigate("/recipe");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo generar la receta");
    }
  };

  return (
    <div>
      <Seo
        title="Generar receta con IA - NotCooked"
        description="Crea recetas personalizadas con IA segun tus ingredientes, utensilios, raciones y restricciones alimentarias."
        path="/generate"
        noIndex
      />
      <PageHeader
        title="Generar receta con IA"
        subtitle="Pide un plato concreto o empieza desde un ingrediente. Rellena al menos uno y NotCooked genera la receta."
        actions={
          <Button type="button" variant="outline" onClick={surpriseMe} disabled={generator.isPending}>
            <Shuffle className="mr-2 h-4 w-4" />
            Sorprendeme
          </Button>
        }
      />

      <div className="mb-6">
        <UsageStatusCard />
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <SectionCard title="Elige como quieres empezar" icon={<Sparkles className="h-5 w-5" />}>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-3xl border border-primary/25 bg-primary/5 p-4">
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
                  <Search className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-bold">Quiero una receta especifica</p>
                  <p className="text-sm leading-5 text-muted-foreground">Escribe el plato: curry, risotto, ramen, tortilla...</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="desiredDish">Plato deseado (opcional)</Label>
                <Input id="desiredDish" placeholder="Ej. risotto de limon, curry cremoso..." {...form.register("desiredDish")} />
              </div>
            </div>

            <div className="rounded-3xl border border-border bg-background p-4">
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Utensils className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-bold">Tengo un ingrediente principal</p>
                  <p className="text-sm leading-5 text-muted-foreground">La IA propone una receta alrededor de lo que ya tienes.</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mainIngredient">Ingrediente principal (opcional)</Label>
                <Input id="mainIngredient" placeholder="Ej. pollo, lentejas, salmon..." {...form.register("mainIngredient")} />
              </div>
            </div>
          </div>

          <p className="mt-4 rounded-2xl bg-secondary px-4 py-3 text-sm font-semibold text-muted-foreground">
            Puedes usar uno o ambos campos. La generacion sigue funcionando igual: la IA crea la receta y despues la abre en la vista de receta.
          </p>

          <div className="mt-5">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold">
              <Wand2 className="h-4 w-4 text-primary" />
              Ideas rapidas
            </p>
            <div className="flex flex-wrap gap-2">
              {RECIPE_IDEAS.map((idea) => (
                <button
                  key={`${idea.ingredient}-${idea.dish}`}
                  type="button"
                  onClick={() => applyIdea(idea)}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary"
                >
                  {idea.ingredient} + {idea.dish}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <Label>Raciones</Label>
            <Controller
              control={form.control}
              name="servings"
              render={({ field }) => (
                <div className="flex items-center gap-3">
                  <Button aria-label="Disminuir raciones" type="button" variant="outline" size="icon" onClick={() => field.onChange(Math.max(1, field.value - 1))}>
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[3rem] text-center text-2xl font-extrabold tabular-nums">{field.value}</span>
                  <Button aria-label="Aumentar raciones" type="button" variant="outline" size="icon" onClick={() => field.onChange(Math.min(20, field.value + 1))}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              )}
            />
          </div>
        </SectionCard>

        <SectionCard title="Utensilios disponibles" icon={<ChefHat className="h-5 w-5" />}>
          <Controller
            control={form.control}
            name="availableTools"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {COMMON_TOOLS.map((tool) => {
                  const active = field.value.includes(tool);
                  return (
                    <button
                      type="button"
                      key={tool}
                      onClick={() => toggleArray("availableTools", tool)}
                      className={cn(
                        "rounded-full border px-4 py-2 text-sm font-semibold transition-all hover:-translate-y-0.5",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-elegant"
                          : "border-border bg-card hover:border-primary/50"
                      )}
                    >
                      {tool}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </SectionCard>

        <SectionCard title="Restricciones alimentarias" icon={<CheckCircle2 className="h-5 w-5" />}>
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
                        "inline-flex items-center rounded-full border px-4 py-2 text-sm font-semibold transition-all hover:-translate-y-0.5",
                        active
                          ? "border-accent bg-accent text-accent-foreground shadow-elegant"
                          : "border-border bg-card hover:border-accent/50"
                      )}
                    >
                      {active && <CheckCircle2 className="mr-1.5 h-4 w-4" />}
                      {diet}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </SectionCard>

        {generator.isPending && (
          <SectionCard className="border-primary/30 bg-primary/5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant animate-float">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <p className="font-bold">Cocinando una propuesta personalizada</p>
                <p className="text-sm leading-6 text-muted-foreground">
                  Ajustando ingredientes, raciones, tecnicas y tiempos. Si Gemini esta ocupado, reintentamos automaticamente sin duplicar la solicitud.
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-primary/15">
                  <div className="h-full w-2/3 rounded-full gradient-primary animate-pulse" />
                </div>
              </div>
            </div>
          </SectionCard>
        )}

        <div className="flex justify-end">
          <PremiumButton type="submit" size="lg" disabled={generator.isPending || usage.loading} className="min-w-[210px]">
            {generator.isPending ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Generando...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" />
                Generar receta
              </>
            )}
          </PremiumButton>
        </div>
      </form>

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title="Has alcanzado el limite diario gratuito"
        description={`Como usuario gratuito puedes generar ${usage.recipesLimit} recetas al dia. Hazte Premium para generar sin limites.`}
      />
    </div>
  );
}
