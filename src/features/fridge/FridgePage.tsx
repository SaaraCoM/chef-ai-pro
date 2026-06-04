import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Plus, Refrigerator, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { PremiumButton } from "@/components/PremiumButton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRecipeGenerator } from "@/features/recipe-generator/useRecipeGenerator";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { useAuthStore } from "@/features/auth/authStore";
import { usageService } from "@/services/usageService";
import { useUsageLimits, useInvalidateUsage } from "@/features/freemium/useUsageLimits";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { Seo } from "@/components/Seo";

const SUGGESTIONS = [
  "Pollo", "Huevos", "Cebolla", "Ajo", "Tomate", "Patata", "Arroz",
  "Pasta", "Atún", "Lentejas", "Garbanzos", "Espinacas", "Calabacín",
  "Pimiento", "Zanahoria", "Leche", "Queso", "Yogur",
];

export default function FridgePage() {
  const navigate = useNavigate();
  const generator = useRecipeGenerator();
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const [items, setItems] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [servings, setServings] = useState(2);
  const [premiumOpen, setPremiumOpen] = useState(false);

  const remaining = useMemo(() => SUGGESTIONS.filter((s) => !items.includes(s)), [items]);

  const add = (name: string) => {
    const v = name.trim();
    if (!v) return;
    if (items.includes(v)) return;
    setItems([...items, v]);
    setDraft("");
  };

  const onSubmit = async () => {
    if (items.length === 0) {
      toast.error("Añade al menos un ingrediente.");
      return;
    }
    if (!usage.canUseFridge) {
      setPremiumOpen(true);
      return;
    }
    if (!usage.canGenerate) {
      setPremiumOpen(true);
      return;
    }
    try {
      const recipe = await generator.mutateAsync({
        mainIngredient: "",
        desiredDish: "",
        servings,
        availableTools: profile?.preferences.tools ?? [],
        dietaryRestrictions: [
          ...(profile?.preferences.dietPresets ?? []),
          ...(profile?.preferences.intolerances ?? []).map((i) => `Sin ${i.toLowerCase()}`),
        ],
        availableIngredients: items,
        mode: "fridge",
      });
      if (user && !usage.isPremium) {
        invalidateUsage();
      }
      setRecipe(recipe);
      toast.success("¡Receta lista con lo que tenías!");
      navigate("/recipe");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar la receta");
    }
  };

  return (
    <div>
      <Seo title="Nevera inteligente — ChefIA Pro" description="Indica los ingredientes que tienes en la nevera y la IA te propondrá recetas reproducibles al instante." path="/fridge" noIndex />
      <PageHeader title="¿Qué hay en mi nevera?" subtitle="Dime qué tienes y la IA te propondrá una receta." />

      <div className="mb-6"><UsageStatusCard /></div>

      {!usage.isPremium && (
        <div className="mb-6 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
          {usage.fridgeEverUsed ? (
            <p>Ya has usado tu prueba gratuita de esta función. <a href="/pricing" className="font-semibold text-primary underline">Hazte Premium</a> para acceso completo.</p>
          ) : (
            <p>Tienes <strong>1 prueba gratuita</strong> de esta función. Después necesitarás Premium.</p>
          )}
        </div>
      )}

      <div className="space-y-6">
        <SectionCard title="Tus ingredientes" icon={<Refrigerator className="h-5 w-5" />}>
          <form
            className="flex gap-2"
            onSubmit={(e) => { e.preventDefault(); add(draft); }}
          >
            <Input
              placeholder="Añade un ingrediente y pulsa Enter (ej. pollo, tomate)..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={50}
            />
            <Button aria-label="Añadir ingrediente" type="submit" variant="outline"><Plus className="h-4 w-4" /></Button>
          </form>

          {items.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {items.map((it) => (
                <Badge key={it} variant="secondary" className="gap-1 py-1.5 pl-3 pr-1.5">
                  {it}
                  <button
                    type="button"
                    onClick={() => setItems(items.filter((x) => x !== it))}
                    className="ml-1 rounded-full p-0.5 hover:bg-foreground/10"
                    aria-label={`Quitar ${it}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          {remaining.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 text-sm text-muted-foreground">Sugerencias rápidas:</p>
              <div className="flex flex-wrap gap-2">
                {remaining.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => add(s)}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-sm hover:border-primary/50"
                  >
                    + {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Raciones">
          <div className="flex items-center gap-3">
            <Button aria-label="Disminuir raciones" type="button" variant="outline" size="icon" onClick={() => setServings(Math.max(1, servings - 1))}>−</Button>
            <span className="min-w-[3rem] text-center text-2xl font-semibold tabular-nums">{servings}</span>
            <Button aria-label="Aumentar raciones" type="button" variant="outline" size="icon" onClick={() => setServings(Math.min(20, servings + 1))}>+</Button>
          </div>
        </SectionCard>

        <div className="flex justify-end">
          <PremiumButton size="lg" disabled={generator.isPending || usage.loading} onClick={onSubmit} className="min-w-[220px]">
            {generator.isPending ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Cocinando con IA...</>
            ) : (
              <><Sparkles className="mr-2 h-5 w-5" />Generar receta</>
            )}
          </PremiumButton>
        </div>
      </div>

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title="Has alcanzado el límite diario gratuito"
        description={`Como usuario gratuito puedes generar ${usage.recipesLimit} recetas al día. Hazte Premium para generar sin límites.`}
      />
    </div>
  );
}