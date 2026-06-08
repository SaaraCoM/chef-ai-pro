import { useEffect, useState } from "react";
import { CalendarPlus, ChefHat, ExternalLink, Loader2, Save, ShoppingBasket, Upload } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/features/auth/authStore";
import { importRecipeService } from "@/services/importRecipeService";
import { recipeRepository } from "@/repositories/recipeRepository";
import { shoppingListService } from "@/services/shoppingListService";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import type { Recipe } from "@/models/recipe";
import { Seo } from "@/components/Seo";

export default function ImportRecipePage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [imported, setImported] = useState<Recipe[]>([]);

  const loadImported = async () => {
    if (!user) return;
    try {
      const recipes = await recipeRepository.list(user.uid);
      setImported(recipes.filter((recipe) => recipe.source === "imported"));
    } catch {
      toast.error("No se pudieron cargar las recetas importadas");
    }
  };

  useEffect(() => {
    void loadImported();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const parse = async () => {
    if (!url.trim() && !text.trim()) {
      toast.error("Pega una URL o el texto de la receta");
      return;
    }
    setLoading(true);
    try {
      const recipe = await importRecipeService.parse({ url: url.trim() || undefined, text: text.trim() || undefined });
      setDraft(recipe);
      toast.success("Receta interpretada. Revisala antes de guardar.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se ha podido leer automaticamente la receta.");
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!user || !draft) return;
    setSaving(true);
    try {
      const id = await recipeRepository.save(user.uid, draft);
      const saved = { ...draft, id };
      setDraft(saved);
      setRecipe(saved);
      await loadImported();
      toast.success("Receta importada correctamente");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo guardar la receta");
    } finally {
      setSaving(false);
    }
  };

  const openRecipe = (recipe: Recipe) => {
    setRecipe(recipe);
    navigate(recipe.id ? `/recipe/${recipe.id}` : "/recipe");
  };

  const createShoppingList = async (recipe: Recipe) => {
    if (!user) return;
    try {
      const id = await shoppingListService.createFromRecipe(user.uid, recipe);
      toast.success("Lista de la compra generada");
      navigate(`/shopping-list?list=${id}`);
    } catch {
      toast.error("No se pudo generar la lista de compra");
    }
  };

  return (
    <div className="space-y-6">
      <Seo title="Importar receta - NotCooked" description="Importa recetas externas desde URL o texto pegado." path="/import" noIndex />
      <PageHeader title="Importar receta" subtitle="Trae recetas externas a NotCooked desde URL, texto o JSON exportado." />

      <SectionCard title="Origen de la receta" icon={<Upload className="h-5 w-5" />}>
        <div className="space-y-4">
          <Input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." />
          <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="O pega aqui el texto completo de la receta, o el JSON antiguo de NotCooked/Supabase" className="min-h-40" />
          <Button onClick={parse} disabled={loading} className="gradient-primary text-primary-foreground">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Importar
          </Button>
        </div>
      </SectionCard>

      {draft && (
        <SectionCard title="Revision antes de guardar" icon={<ChefHat className="h-5 w-5" />}>
          <div className="space-y-4">
            <Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
            <Textarea
              value={draft.summary.whatItIs}
              onChange={(event) => setDraft({ ...draft, summary: { ...draft.summary, whatItIs: event.target.value } })}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <Input type="number" value={draft.servings} onChange={(event) => setDraft({ ...draft, servings: Number(event.target.value) || 1 })} />
              <Input value={draft.summary.difficulty} onChange={(event) => setDraft({ ...draft, summary: { ...draft.summary, difficulty: event.target.value } })} />
              <Input type="number" value={draft.summary.estimatedTimeMinutes} onChange={(event) => setDraft({ ...draft, summary: { ...draft.summary, estimatedTimeMinutes: Number(event.target.value) || 0 } })} />
            </div>
            <div className="rounded-lg border p-3">
              <p className="mb-2 text-sm font-semibold">Ingredientes detectados</p>
              <ul className="list-disc pl-5 text-sm text-muted-foreground">
                {draft.ingredients.map((ingredient, index) => <li key={index}>{ingredient.quantity || "al gusto"} {ingredient.unit} {ingredient.name}</li>)}
              </ul>
            </div>
            <div className="rounded-lg border p-3">
              <p className="mb-2 text-sm font-semibold">Pasos detectados</p>
              <ol className="list-decimal pl-5 text-sm text-muted-foreground">
                {draft.steps.map((step, index) => <li key={index}>{step.text}</li>)}
              </ol>
            </div>
            <Button onClick={save} disabled={saving} className="gradient-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Guardar receta importada
            </Button>
          </div>
        </SectionCard>
      )}

      <SectionCard title="Mis recetas importadas">
        {imported.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aun no has guardado recetas importadas.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {imported.map((recipe) => (
              <div key={recipe.id} className="rounded-lg border bg-card/60 p-4">
                <div className="font-medium">{recipe.title}</div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{recipe.summary.whatItIs}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => openRecipe(recipe)}><ChefHat className="mr-2 h-4 w-4" /> Cocinar</Button>
                  <Button size="sm" variant="outline" onClick={() => void createShoppingList(recipe)}><ShoppingBasket className="mr-2 h-4 w-4" /> Compra</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate("/planner")}><CalendarPlus className="mr-2 h-4 w-4" /> Planner</Button>
                  {recipe.sourceUrl && (
                    <Button size="sm" variant="ghost" asChild><a href={recipe.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> Fuente</a></Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
