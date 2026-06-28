import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownAZ, Clock, Search, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/EmptyState";
import { LoadingView } from "@/components/LoadingView";
import { PageHeader } from "@/components/PageHeader";
import { PremiumButton } from "@/components/PremiumButton";
import { Seo } from "@/components/Seo";
import { analyticsService } from "@/services/analyticsService";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { toast } from "sonner";
import { SavedRecipeCard } from "./SavedRecipeCard";
import { useDeleteRecipe, useSavedRecipes } from "./useSavedRecipes";

type SortMode = "recent" | "name" | "time";

export default function SavedRecipesPage() {
  useEffect(() => {
    analyticsService.capture("my_recipes_opened", { source: "route" });
  }, []);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const { data, isLoading } = useSavedRecipes(user?.uid);
  const del = useDeleteRecipe(user?.uid);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("recent");

  const filtered = useMemo(() => {
    const recipes = data ? [...data] : [];
    const term = query.trim().toLowerCase();
    const matched = term
      ? recipes.filter((recipe) => recipe.title.toLowerCase().includes(term) || recipe.summary.whatItIs.toLowerCase().includes(term))
      : recipes;

    if (sort === "name") {
      return matched.sort((left, right) => left.title.localeCompare(right.title));
    }
    if (sort === "time") {
      return matched.sort((left, right) => left.summary.estimatedTimeMinutes - right.summary.estimatedTimeMinutes);
    }
    return matched;
  }, [data, query, sort]);

  if (isLoading) return <LoadingView label="Cargando recetas..." />;

  return (
    <div>
      <Seo title="Mis recetas - NotCooked" description="Tu colección personal de recetas guardadas. Búscalas, edítalas y cocínalas paso a paso." path="/saved" noIndex />
      <PageHeader title="Mis recetas" subtitle={`${data?.length ?? 0} recetas guardadas en tu colección`} />

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
        <div className="grid gap-3 sm:grid-cols-[1fr_210px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar por nombre o descripción..." value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <Select value={sort} onValueChange={(value) => setSort(value as SortMode)}>
            <SelectTrigger>
              <SelectValue placeholder="Ordenar" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent"><ArrowDownAZ className="mr-2 h-4 w-4" />Recientes</SelectItem>
              <SelectItem value="name">Nombre</SelectItem>
              <SelectItem value="time"><Clock className="mr-2 h-4 w-4" />Más rápidas</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="lg:w-80"><UsageStatusCard /></div>
      </div>

      {!filtered.length ? (
        <EmptyState
          title={query ? "Sin resultados" : "Aún no tienes recetas"}
          description={query ? "Prueba con otra búsqueda." : "Genera tu primera receta con IA."}
          action={!query && <PremiumButton onClick={() => navigate("/generate")}><Sparkles className="mr-2 h-4 w-4" />Generar</PremiumButton>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((recipe, index) => (
            <div key={recipe.id ?? recipe.title} className="stagger-in" style={{ animationDelay: `${index * 45}ms` }}>
              <SavedRecipeCard
                recipe={recipe}
                onOpen={() => { setRecipe(recipe); navigate(`/recipe/${recipe.id}`); }}
                onDelete={async () => {
                  if (!recipe.id) return;
                  try {
                    await del.mutateAsync(recipe.id);
                    toast.success("Eliminada");
                  } catch {
                    toast.error("No se pudo eliminar");
                  }
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
