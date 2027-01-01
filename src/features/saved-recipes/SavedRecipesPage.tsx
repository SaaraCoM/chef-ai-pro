import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownAZ, Clock, Heart, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/EmptyState";
import { LoadingView } from "@/components/LoadingView";
import { PageHeader } from "@/components/PageHeader";
import { PremiumButton } from "@/components/PremiumButton";
import { Seo } from "@/components/Seo";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { toast } from "sonner";
import { SavedRecipeCard } from "./SavedRecipeCard";
import { useDeleteRecipe, useSavedRecipes, useToggleFavorite } from "./useSavedRecipes";

type SortMode = "recent" | "name" | "time";
type FilterMode = "all" | "favorites";

export default function SavedRecipesPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const { data, isLoading } = useSavedRecipes(user?.uid);
  const del = useDeleteRecipe(user?.uid);
  const toggleFav = useToggleFavorite(user?.uid);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("recent");
  const [filter, setFilter] = useState<FilterMode>("all");

  const favoritesCount = useMemo(
    () => (data ?? []).filter((recipe) => recipe.isFavorite === true).length,
    [data],
  );

  const filtered = useMemo(() => {
    const recipes = data ? [...data] : [];
    const byFavorite = filter === "favorites"
      ? recipes.filter((recipe) => recipe.isFavorite === true)
      : recipes;
    const term = query.trim().toLowerCase();
    const matched = term
      ? byFavorite.filter(
          (recipe) =>
            recipe.title.toLowerCase().includes(term)
            || recipe.summary.whatItIs.toLowerCase().includes(term),
        )
      : byFavorite;

    if (sort === "name") {
      return matched.sort((left, right) => left.title.localeCompare(right.title));
    }
    if (sort === "time") {
      return matched.sort((left, right) => left.summary.estimatedTimeMinutes - right.summary.estimatedTimeMinutes);
    }
    return matched;
  }, [data, filter, query, sort]);

  if (isLoading) return <LoadingView label="Cargando recetas..." />;

  return (
    <div>
      <Seo title="Mis recetas - NotCooked" description="Tu colección personal de recetas guardadas. Búscalas, edítalas y cocínalas paso a paso." path="/saved" noIndex />
      <PageHeader
        title="Mis recetas"
        subtitle={`${data?.length ?? 0} recetas guardadas · ${favoritesCount} favoritas`}
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={filter === "all" ? "default" : "outline"}
              onClick={() => setFilter("all")}
              className={filter === "all" ? "gradient-primary text-primary-foreground" : ""}
            >
              Todas ({data?.length ?? 0})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filter === "favorites" ? "default" : "outline"}
              onClick={() => setFilter("favorites")}
              className={filter === "favorites" ? "gradient-primary text-primary-foreground" : ""}
            >
              <Heart className={`mr-1.5 h-3.5 w-3.5 ${filter === "favorites" ? "fill-current" : ""}`} />
              Favoritas ({favoritesCount})
            </Button>
          </div>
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
                <SelectItem value="recent"><ArrowDownAZ className="mr-2 inline h-4 w-4" />Recientes</SelectItem>
                <SelectItem value="name">Nombre</SelectItem>
                <SelectItem value="time"><Clock className="mr-2 inline h-4 w-4" />Más rápidas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="lg:w-80"><UsageStatusCard /></div>
      </div>

      {!filtered.length ? (
        <EmptyState
          title={filter === "favorites" ? "Sin recetas favoritas" : query ? "Sin resultados" : "Aún no tienes recetas"}
          description={
            filter === "favorites"
              ? "Pulsa el corazón en cualquiera de tus recetas para encontrarla aquí al instante."
              : query
                ? "Prueba con otra búsqueda."
                : "Genera tu primera receta con IA."
          }
          action={
            filter === "favorites" ? (
              <Button variant="outline" onClick={() => setFilter("all")}>Ver todas</Button>
            ) : !query ? (
              <PremiumButton onClick={() => navigate("/generate")}><Sparkles className="mr-2 h-4 w-4" />Generar</PremiumButton>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((recipe, index) => (
            <div key={recipe.id ?? recipe.title} className="stagger-in" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
              <SavedRecipeCard
                recipe={recipe}
                onOpen={() => { setRecipe(recipe); navigate(`/recipe/${recipe.id}`); }}
                onToggleFavorite={async () => {
                  const next = recipe.isFavorite !== true;
                  try {
                    await toggleFav.mutateAsync({ recipe, isFavorite: next });
                    toast.success(next ? "Añadida a favoritos" : "Quitada de favoritos");
                  } catch {
                    toast.error("No se pudo actualizar favoritos");
                  }
                }}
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
