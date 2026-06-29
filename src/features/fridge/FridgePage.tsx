import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Apple,
  Bean,
  Beef,
  Carrot,
  Cherry,
  Drumstick,
  Egg,
  Fish,
  Grape,
  Leaf,
  Loader2,
  Milk,
  Plus,
  Refrigerator,
  Salad,
  Sparkles,
  Trash2,
  Wheat,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { AIGenerationPanel } from "@/components/AIGenerationPanel";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { Seo } from "@/components/Seo";
import { PremiumModal } from "@/features/freemium/PremiumModal";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { useInvalidateUsage, useUsageLimits } from "@/features/freemium/useUsageLimits";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { useRecipeGenerator } from "@/features/recipe-generator/useRecipeGenerator";
import { useTranslation } from "@/i18n/LanguageProvider";
import { localizeDomainLabel } from "@/i18n/domainLabels";

const SUGGESTIONS = [
  "Pollo", "Huevos", "Cebolla", "Ajo", "Tomate", "Patata", "Arroz",
  "Pasta", "Atún", "Lentejas", "Garbanzos", "Espinacas", "Calabacín",
  "Pimiento", "Zanahoria", "Leche", "Queso", "Yogur",
];

const QUICK_PACKS = [
  { name: "Cena rápida", items: ["Huevos", "Patata", "Cebolla"] },
  { name: "Proteico", items: ["Pollo", "Arroz", "Espinacas"] },
  { name: "Vegetal", items: ["Garbanzos", "Tomate", "Calabacín"] },
];

const INGREDIENT_ICONS: Array<{ words: string[]; icon: LucideIcon }> = [
  { words: ["pollo", "pavo"], icon: Drumstick },
  { words: ["ternera", "cerdo", "carne"], icon: Beef },
  { words: ["huevo"], icon: Egg },
  { words: ["leche", "queso", "yogur", "nata"], icon: Milk },
  { words: ["arroz", "pasta", "pan", "harina", "avena"], icon: Wheat },
  { words: ["zanahoria", "patata", "cebolla", "ajo", "pimiento", "calabacin"], icon: Carrot },
  { words: ["tomate", "espinacas", "lechuga"], icon: Salad },
  { words: ["lentejas", "garbanzos", "alubias"], icon: Bean },
  { words: ["atun", "salmon", "merluza", "pescado"], icon: Fish },
  { words: ["manzana"], icon: Apple },
  { words: ["uva"], icon: Grape },
  { words: ["fruta"], icon: Cherry },
];

const showLegacyLoadingPanel = false;

function normalizeIngredient(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function iconForIngredient(name: string): LucideIcon {
  const clean = normalizeIngredient(name);
  const match = INGREDIENT_ICONS.find((entry) => entry.words.some((word) => clean.includes(word)));
  return match?.icon ?? Leaf;
}

function IngredientIcon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  const Icon = iconForIngredient(name);
  return <Icon className={className} aria-hidden="true" />;
}

function FridgeAnimation({ items, loading, aiLabel }: { items: string[]; loading: boolean; aiLabel: string }) {
  const displayItems = items.slice(0, 8);

  return (
    <div className="fridge-stage" aria-hidden="true">
      <div className={`fridge-illustration ${items.length > 0 || loading ? "is-open" : ""}`}>
        <div className="fridge-cabinet">
          <div className="fridge-shelf shelf-top">
            {displayItems.slice(0, 4).map((item, index) => (
              <span key={`${item}-${index}`} className="fridge-ingredient" style={{ animationDelay: `${index * 70}ms` }}>
                <IngredientIcon name={item} className="h-5 w-5" />
              </span>
            ))}
          </div>
          <div className="fridge-shelf shelf-bottom">
            {displayItems.slice(4, 8).map((item, index) => (
              <span key={`${item}-${index}`} className="fridge-ingredient" style={{ animationDelay: `${(index + 4) * 70}ms` }}>
                <IngredientIcon name={item} className="h-5 w-5" />
              </span>
            ))}
          </div>
          <div className="fridge-drawer" />
        </div>
        <div className="fridge-door">
          <div className="fridge-handle" />
          <div className="fridge-note">{aiLabel}</div>
        </div>
        {loading && <div className="fridge-glow" />}
      </div>
    </div>
  );
}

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
  const submittingRef = useRef(false);
  const { language, text } = useTranslation();

  const remaining = useMemo(() => SUGGESTIONS.filter((suggestion) => !items.includes(suggestion)), [items]);

  const add = (name: string) => {
    const value = name.trim();
    if (!value || items.includes(value)) return;
    setItems([...items, value]);
    setDraft("");
  };

  const addPack = (packItems: string[]) => {
    const next = [...items];
    for (const item of packItems) {
      if (!next.includes(item)) next.push(item);
    }
    setItems(next);
  };

  const onSubmit = async () => {
    if (submittingRef.current || generator.isPending || usage.loading) return;
    submittingRef.current = true;

    if (items.length === 0) {
      toast.error(text("Add at least one ingredient.", "Añade al menos un ingrediente."));
      submittingRef.current = false;
      return;
    }
    if (!usage.canUseFridge || !usage.canGenerate) {
      setPremiumOpen(true);
      submittingRef.current = false;
      return;
    }

    try {
      const recipe = await generator.mutateAsync({
        mainIngredient: "",
        desiredDish: "",
        recipeDetails: "",
        servings,
        availableTools: profile?.preferences.tools ?? [],
        unavailableTools: [],
        avoidedTools: [],
        dietaryRestrictions: [
          ...(profile?.preferences.dietPresets ?? []),
          ...(profile?.preferences.intolerances ?? []).map((item) => `Sin ${item.toLowerCase()}`),
        ],
        availableIngredients: items,
        mode: "fridge",
        language: profile?.preferences.preferredLanguage ?? "en",
      });
      if (user && !usage.isPremium) invalidateUsage();
      setRecipe(recipe);
      toast.success(text("Recipe ready with what you had", "Receta lista con lo que tenías"));
      navigate("/recipe");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not generate the recipe", "No se pudo generar la receta"));
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div>
      <Seo title={text("Smart fridge - NotCooked", "Nevera inteligente - NotCooked")} description={text("Tell us what is in your fridge and AI will suggest a practical recipe.", "Indica los ingredientes que tienes en la nevera y la IA te propondrá recetas reproducibles al instante.")} path="/fridge" noIndex />
      <PageHeader title={text("What is in my fridge?", "¿Qué hay en mi nevera?")} subtitle={text("Tell me what you have and AI will suggest a recipe.", "Dime qué tienes y la IA te propondrá una receta.")} />

      <div className="mb-6 max-w-md"><UsageStatusCard /></div>

      {!usage.isPremium && (
        <div className="mb-6 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
          {usage.fridgeEverUsed ? (
            <p>{text("You have used your free trial for this feature.", "Ya has usado tu prueba gratuita de esta función.")} <a href="/pricing" className="font-semibold text-primary underline">{text("Go Premium", "Hazte Premium")}</a> {text("for full access.", "para acceso completo.")}</p>
          ) : (
            <p>{text("You have", "Tienes")} <strong>{text("1 free trial", "1 prueba gratuita")}</strong> {text("of this feature. Premium is required afterwards.", "de esta función. Después necesitarás Premium.")}</p>
          )}
        </div>
      )}

      <div className="mb-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
        <div className="border-y border-border/80 bg-card/80 p-4 lg:border lg:shadow-soft">
          <div className="flex flex-wrap items-center gap-2">
            {items.length === 0 ? (
              <span className="text-sm text-muted-foreground">{text("Add ingredients to open the smart fridge.", "Añade ingredientes para abrir la nevera inteligente.")}</span>
            ) : (
              items.slice(0, 10).map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-sm font-semibold text-primary">
                  <IngredientIcon name={item} />
                  {localizeDomainLabel(item, language)}
                </span>
              ))
            )}
          </div>
        </div>
        <FridgeAnimation items={items} loading={generator.isPending} aiLabel={text("AI", "IA")} />
      </div>

      <div className="space-y-6">
        <SectionCard
          title={text("Your ingredients", "Tus ingredientes")}
          icon={<Refrigerator className="h-5 w-5" />}
          actions={items.length > 0 ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setItems([])}>
              <Trash2 className="mr-2 h-4 w-4" />
              {text("Clear", "Limpiar")}
            </Button>
          ) : null}
        >
          <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); add(draft); }}>
            <Input
              placeholder={text("Add an ingredient and press Enter (e.g. chicken, tomato)...", "Añade un ingrediente y pulsa Enter (ej. pollo, tomate)...")}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={50}
            />
            <Button aria-label={text("Add ingredient", "Añadir ingrediente")} type="submit" variant="outline"><Plus className="h-4 w-4" /></Button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK_PACKS.map((pack) => (
              <button
                key={pack.name}
                type="button"
                onClick={() => addPack(pack.items)}
                className="motion-chip rounded-full border border-primary/30 bg-primary/5 px-3 py-1.5 text-sm font-semibold text-primary hover:bg-primary/10"
              >
                + {pack.name === "Cena rápida" ? text("Quick dinner", "Cena rápida") : pack.name === "Proteico" ? text("High protein", "Proteico") : text("Plant-based", "Vegetal")}
              </button>
            ))}
          </div>

          {items.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {items.map((item, index) => (
                <Badge key={item} variant="secondary" className="gap-1 py-1.5 pl-3 pr-1.5 stagger-in" style={{ animationDelay: `${index * 35}ms` }}>
                  <IngredientIcon name={item} className="h-3.5 w-3.5" />
                  {localizeDomainLabel(item, language)}
                  <button
                    type="button"
                    onClick={() => setItems(items.filter((candidate) => candidate !== item))}
                    className="ml-1 rounded-full p-0.5 hover:bg-foreground/10"
                    aria-label={text(`Remove ${localizeDomainLabel(item, language)}`, `Quitar ${item}`)}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          {remaining.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 text-sm text-muted-foreground">{text("Quick suggestions:", "Sugerencias rápidas:")}</p>
              <div className="flex flex-wrap gap-2">
                {remaining.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => add(suggestion)}
                    className="motion-chip rounded-full border border-border bg-card px-3 py-1.5 text-sm hover:border-primary/50 hover:bg-secondary/70"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <IngredientIcon name={suggestion} className="h-3.5 w-3.5" />
                      {localizeDomainLabel(suggestion, language)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title={text("Servings", "Raciones")}>
          <div className="flex items-center gap-3">
            <Button aria-label={text("Decrease servings", "Disminuir raciones")} type="button" variant="outline" size="icon" onClick={() => setServings(Math.max(1, servings - 1))}>-</Button>
            <span className="min-w-[3rem] text-center text-2xl font-semibold tabular-nums">{servings}</span>
            <Button aria-label={text("Increase servings", "Aumentar raciones")} type="button" variant="outline" size="icon" onClick={() => setServings(Math.min(20, servings + 1))}>+</Button>
          </div>
        </SectionCard>

        {generator.isPending ? (
          <AIGenerationPanel
            title={text("Finding the best combination", "Buscando la mejor combinación")}
            description={text("AI is combining your ingredients with techniques, timing and nutritional balance.", "La IA está cruzando lo que tienes en la nevera con técnicas, tiempos y equilibrio nutricional.")}
            steps={[text("Fridge", "Nevera"), text("Recipe", "Receta"), text("Macros", "Macros")]}
          />
        ) : null}

        {showLegacyLoadingPanel && generator.isPending && (
          <SectionCard className="border-primary/30 bg-primary/5">
            <div className="flex items-center gap-4">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <div>
                <p className="font-semibold">{text("Finding the best combination", "Buscando la mejor combinación")}</p>
                <p className="text-sm text-muted-foreground">{text("AI is turning your ingredients into a complete recipe. If Gemini is busy, we retry without duplicating the request.", "La IA está convirtiendo tus ingredientes en una receta completa. Si Gemini está ocupado, reintentamos sin duplicar la solicitud.")}</p>
              </div>
            </div>
          </SectionCard>
        )}

        <div className="flex justify-end">
          <PremiumButton size="lg" disabled={generator.isPending || usage.loading} onClick={onSubmit} className="min-w-[220px]">
            {generator.isPending ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" />{text("Generating with retries...", "Generando con reintentos...")}</>
            ) : (
              <><Sparkles className="mr-2 h-5 w-5" />{text("Generate recipe", "Generar receta")}</>
            )}
          </PremiumButton>
        </div>
      </div>

      <PremiumModal
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        title={text("You reached the free daily limit", "Has alcanzado el límite diario gratuito")}
        description={text(`Free users can generate ${usage.recipesLimit} recipes per day. Go Premium for unlimited recipes.`, `Como usuario gratuito puedes generar ${usage.recipesLimit} recetas al día. Hazte Premium para generar sin límites.`)}
      />
    </div>
  );
}
