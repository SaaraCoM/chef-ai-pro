import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Sparkles, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { PremiumButton } from "@/components/PremiumButton";
import { recipeGeneratorSchema, type RecipeGeneratorForm, type RecipeGeneratorParsed } from "./recipeGeneratorSchema";
import { useRecipeGenerator } from "./useRecipeGenerator";
import { useRecipeStore } from "../recipe-view/recipeStore";
import { COMMON_TOOLS, DIETARY_PRESETS } from "@/core/constants";
import { cn } from "@/lib/utils";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { useUsageLimits, useInvalidateUsage } from "@/features/freemium/useUsageLimits";
import { useAuthStore } from "@/features/auth/authStore";
import { usageService } from "@/services/usageService";
import { Seo } from "@/components/Seo";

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

  // Prefill tools + dietary restrictions from the user's saved profile preferences once available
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
        ...prefs.intolerances.map((i) => `Sin ${i.toLowerCase()}`),
      ];
      if (merged.length > 0) form.setValue("dietaryRestrictions", merged);
    }
  }, [profile, form]);

  const toggleArray = (field: "availableTools" | "dietaryRestrictions", value: string) => {
    const cur = form.getValues(field) ?? [];
    form.setValue(field, cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value]);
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
      if (user && !usage.isPremium) {
        invalidateUsage();
      }
      setRecipe(recipe);
      toast.success("¡Receta generada!");
      navigate("/recipe");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar la receta");
    }
  };

  return (
    <div>
      <Seo
        title="Generar receta con IA — ChefIA Pro"
        description="Crea recetas personalizadas con IA según tus ingredientes, utensilios, raciones y restricciones alimentarias."
        path="/generate"
        noIndex
      />
      <PageHeader
        title="Generar receta con IA"
        subtitle="Cuéntale a tu chef qué quieres cocinar y la IA hará el resto"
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

          <div className="mt-4 space-y-2">
            <Label>Raciones</Label>
            <Controller
              control={form.control}
              name="servings"
              render={({ field }) => (
                <div className="flex items-center gap-3">
                  <Button aria-label="Disminuir raciones" type="button" variant="outline" size="icon" onClick={() => field.onChange(Math.max(1, field.value - 1))}>
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[3rem] text-center text-2xl font-semibold tabular-nums">{field.value}</span>
                  <Button aria-label="Aumentar raciones" type="button" variant="outline" size="icon" onClick={() => field.onChange(Math.min(20, field.value + 1))}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              )}
            />
          </div>
        </SectionCard>

        <SectionCard title="Utensilios disponibles">
          <Controller
            control={form.control}
            name="availableTools"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {COMMON_TOOLS.map((t) => {
                  const active = field.value.includes(t);
                  return (
                    <button
                      type="button"
                      key={t}
                      onClick={() => toggleArray("availableTools", t)}
                      className={cn(
                        "rounded-full border px-4 py-2 text-sm transition-all",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-elegant"
                          : "border-border bg-card hover:border-primary/50"
                      )}
                    >
                      {t}
                    </button>
                  );
                })}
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
                {DIETARY_PRESETS.map((d) => {
                  const active = field.value.includes(d);
                  return (
                    <button
                      type="button"
                      key={d}
                      onClick={() => toggleArray("dietaryRestrictions", d)}
                      className={cn(
                        "rounded-full border px-4 py-2 text-sm transition-all",
                        active
                          ? "border-accent bg-accent text-accent-foreground shadow-elegant"
                          : "border-border bg-card hover:border-accent/50"
                      )}
                    >
                      {active && <Badge variant="secondary" className="mr-1">✓</Badge>}
                      {d}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </SectionCard>

        <div className="flex justify-end">
          <PremiumButton type="submit" size="lg" disabled={generator.isPending || usage.loading} className="min-w-[200px]">
            {generator.isPending ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cocinando con IA...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" /> Generar receta
              </>
            )}
          </PremiumButton>
        </div>

        {/* Hide textarea helper noop to silence unused import */}
        <Textarea className="hidden" />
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