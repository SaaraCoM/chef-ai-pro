import { useEffect, useState } from "react";
import { CalendarPlus, ChefHat, ExternalLink, FileText, ImageIcon, Loader2, Save, ShoppingBasket, Upload, X } from "lucide-react";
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

const ALLOWED_FILE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf"]);
const MAX_IMPORT_BYTES = 4_000_000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No se pudo leer el archivo"));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
    reader.readAsDataURL(file);
  });
}

export default function ImportRecipePage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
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

  const onSelectFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    if (!selected) return;
    if (!ALLOWED_FILE_TYPES.has(selected.type)) {
      toast.error("Formato no soportado. Usa PNG, JPEG, WebP o PDF.");
      event.target.value = "";
      return;
    }
    if (selected.size > MAX_IMPORT_BYTES) {
      toast.error("El archivo supera el límite de 4 MB.");
      event.target.value = "";
      return;
    }
    setFile(selected);
  };

  const parse = async () => {
    if (!url.trim() && !text.trim() && !file) {
      toast.error("Pega una URL, texto o sube una foto/PDF de la receta");
      return;
    }
    setLoading(true);
    try {
      const fileDataUrl = file ? await readFileAsDataUrl(file) : undefined;
      const recipe = await importRecipeService.parse({
        url: url.trim() || undefined,
        text: text.trim() || undefined,
        fileDataUrl,
        fileName: file?.name,
        mimeType: file?.type,
      });
      setDraft(recipe);
      toast.success("Receta interpretada. Revísala antes de guardar.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se ha podido leer automáticamente la receta.");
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
      <PageHeader title="Importar receta" subtitle="Trae recetas desde Reels, YouTube, TikTok, webs, fotos, PDF, texto o JSON exportado." />

      <SectionCard title="Origen de la receta" icon={<Upload className="h-5 w-5" />}>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="import-url" className="text-sm font-medium text-foreground">URL (web, YouTube, Instagram Reel, TikTok)</label>
            <Input id="import-url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." />
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-foreground">Foto o PDF de la receta</span>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-secondary/35 px-4 py-5 text-center transition-colors hover:border-primary/50 hover:bg-secondary/60">
              <div className="flex items-center gap-2 text-primary">
                <ImageIcon className="h-5 w-5" />
                <FileText className="h-5 w-5" />
              </div>
              <span className="text-sm font-medium text-foreground">
                {file ? file.name : "Subir foto (PNG, JPG, WebP) o PDF"}
              </span>
              <span className="text-xs text-muted-foreground">Máximo 4 MB · La IA extrae ingredientes y pasos</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={onSelectFile}
                className="sr-only"
              />
            </label>
            {file && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setFile(null)} className="text-xs text-muted-foreground">
                <X className="mr-1 h-3.5 w-3.5" /> Quitar archivo
              </Button>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="import-text" className="text-sm font-medium text-foreground">O pega el texto / JSON</label>
            <Textarea id="import-text" value={text} onChange={(event) => setText(event.target.value)} placeholder="Pega aquí el texto completo de la receta o el JSON exportado de NotCooked" className="min-h-36" />
          </div>

          <Button onClick={parse} disabled={loading} className="gradient-primary text-primary-foreground">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            {loading ? "Interpretando..." : "Importar"}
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
