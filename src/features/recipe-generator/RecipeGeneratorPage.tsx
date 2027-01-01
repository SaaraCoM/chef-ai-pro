import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Minus, Plus, Shuffle, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/PageHeader";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { Seo } from "@/components/Seo";
import { DinersTable3D } from "@/components/three/DinersTable3D";
import { KitchenAppliances3D } from "@/components/three/KitchenAppliances3D";
import { LoadingPot3D } from "@/components/three/LoadingPot3D";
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
  { ingredient: "Salmón", dish: "bowl con arroz" },
  { ingredient: "Calabacín", dish: "pasta ligera" },
  { ingredient: "Lentejas", dish: "guiso rápido" },
];

export default function RecipeGeneratorPage() {
  const navigate = useNavigate();
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const generator = useRecipeGenerator();
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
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
        description="Crea recetas personalizadas con IA según tus ingredientes, utensilios, raciones y restricciones alimentarias."
        path="/generate"
        noIndex
      />
      <PageHeader
        title="Generar receta con IA"
        subtitle="Cuéntale a tu chef qué quieres cocinar y la IA hará el resto"
        actions={
          <Button type="button" variant="outline" onClick={surpriseMe} disabled={generator.isPending}>
            <Shuffle className="mr-2 h-4 w-4" />
            Sorpréndeme
          </Button>
        }
      />

      <div className="mb-6">
        <UsageStatusCard />
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <SectionCard title="¿Qué quieres cocinar?" icon={<Sparkles className="h-5 w-5" />}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="mainIngredient">Ingrediente principal (opcional)</Label>
              <Input id="mainIngredient" placeholder="Pollo, lentejas, salmón..." {...form.register("mainIngredient")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="desiredDish">Plato deseado (opcional)</Label>
              <Input id="desiredDish" placeholder="Curry, ensalada, guiso..." {...form.register("desiredDish")} />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Rellena al menos uno de los dos campos.</p>

          <div className="mt-5">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium">
              <Wand2 className="h-4 w-4 text-primary" />
              Ideas rápidas
            </p>
            <div className="flex flex-wrap gap-2">
              {RECIPE_IDEAS.map((idea) => (
                <button
                  key={`${idea.ingredient}-${idea.dish}`}
                  type="button"
                  onClick={() => applyIdea(idea)}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary"
                >
                  {idea.ingredient} + {idea.dish}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <Controller
              control={form.control}
              name="servings"
              render={({ field }) => (
                <DinersTable3D value={field.value} onChange={field.onChange} max={10} />
              )}
            />
          </div>
        </SectionCard>

        <SectionCard title="Tu cocina y electrodomésticos">
          <Controller
            control={form.control}
            name="availableTools"
            render={({ field }) => (
              <div className="space-y-4">
                <KitchenAppliances3D
                  selectedTools={field.value}
                  onToggleTool={(tool) => toggleArray("availableTools", tool)}
                />
                <div className="flex flex-wrap gap-2">
                  {COMMON_TOOLS.map((tool) => {
                    const active = field.value.includes(tool);
                    return (
                      <button
                        type="button"
                        key={tool}
                        onClick={() => toggleArray("availableTools", tool)}
                        className={cn(
                          "rounded-full border-2 px-4 py-1.5 text-xs font-bold transition-all active:translate-y-0.5",
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_hsl(var(--primary-deep))]"
                            : "border-border bg-card hover:border-primary/50"
                        )}
                      >
                        {tool}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          />
        </SectionCard>

        <SectionCard title="Restricciones alimentarias">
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
                        "rounded-full border px-4 py-2 text-sm transition-all hover:-translate-y-0.5",
                        active
                          ? "border-accent bg-accent text-accent-foreground shadow-elegant"
                          : "border-border bg-card hover:border-accent/50"
                      )}
                    >
                      {active && <Badge variant="secondary" className="mr-1">OK</Badge>}
                      {diet}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </SectionCard>

        {generator.isPending && (
          <SectionCard className="border-2 border-primary/40 bg-primary/5">
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <LoadingPot3D className="h-32 w-32 shrink-0" />
              <div className="flex-1 text-center sm:text-left">
                <p className="font-display text-lg font-bold text-foreground">Cocinando tu receta a fuego lento…</p>
                <p className="text-sm text-muted-foreground">Ajustando ingredientes, comensales, electrodomésticos y tiempos.</p>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-primary/15">
                  <div className="h-full w-2/3 rounded-full gradient-primary animate-pulse" />
                </div>
              </div>
            </div>
          </SectionCard>
        )}

        <div className="flex justify-end">
          <PremiumButton type="submit" size="lg" disabled={generator.isPending || usage.loading} className="min-w-[200px]">
            {generator.isPending ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Generando con reintentos...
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
        title="Has alcanzado el límite diario gratuito"
        description={`Como usuario gratuito puedes generar ${usage.recipesLimit} recetas al día. Hazte Premium para generar sin límites.`}
      />
    </div>
  );
}
