import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { LoadingView } from "@/components/LoadingView";
import { EmptyState } from "@/components/EmptyState";
import { PremiumButton } from "@/components/PremiumButton";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { useSavedRecipes, useDeleteRecipe } from "./useSavedRecipes";
import { SavedRecipeCard } from "./SavedRecipeCard";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { toast } from "sonner";
import { Seo } from "@/components/Seo";

export default function SavedRecipesPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const { data, isLoading } = useSavedRecipes(user?.uid);
  const del = useDeleteRecipe(user?.uid);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return term ? data.filter((r) => r.title.toLowerCase().includes(term)) : data;
  }, [data, q]);

  if (isLoading) return <LoadingView label="Cargando recetas..." />;

  return (
    <div>
      <Seo title="Mis recetas — ChefIA Pro" description="Tu colección personal de recetas guardadas. Búscalas, edítalas y cocínalas paso a paso." path="/saved" noIndex />
      <PageHeader title="Mis recetas" subtitle="Tu colección culinaria personal" />
      <div className="mb-6 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar receta..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="sm:w-80"><UsageStatusCard /></div>
      </div>
      {!filtered.length ? (
        <EmptyState
          title={q ? "Sin resultados" : "Aún no tienes recetas"}
          description={q ? "Prueba con otra búsqueda." : "Genera tu primera receta con IA."}
          action={!q && <PremiumButton onClick={() => navigate("/generate")}><Sparkles className="mr-2 h-4 w-4" />Generar</PremiumButton>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <SavedRecipeCard
              key={r.id}
              recipe={r}
              onOpen={() => { setRecipe(r); navigate(`/recipe/${r.id}`); }}
              onDelete={async () => {
                if (!r.id) return;
                try { await del.mutateAsync(r.id); toast.success("Eliminada"); }
                catch { toast.error("No se pudo eliminar"); }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}