import { useState } from "react";
import { ExternalLink, Instagram, Loader2, Plus, Save, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/i18n/LanguageProvider";
import type { AppLanguage } from "@/models/language";
import type { Recipe } from "@/models/recipe";
import { recipeRepository } from "@/repositories/recipeRepository";
import { instagramReelImportService } from "@/services/instagramReelImportService";

interface InstagramReelImporterProps {
  uid: string;
  language: AppLanguage;
  onSaved: (recipe: Recipe) => void;
  onUseManual: (url: string) => void;
}

export function InstagramReelImporter({ uid, language, onSaved, onUseManual }: InstagramReelImporterProps) {
  const { text } = useTranslation();
  const [url, setUrl] = useState("");
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  const preview = async () => {
    if (!url.trim()) {
      setError({ message: text("Paste a public Instagram Reel URL.", "Pega la URL pública de un Reel de Instagram.") });
      return;
    }
    setLoading(true);
    setError(null);
    setDraft(null);
    try {
      const result = await instagramReelImportService.preview(url.trim(), language);
      setDraft({ ...result.recipe, importMetadata: result.importMetadata });
      if (result.importMetadata.incompleteFields.length > 0) {
        toast.info(text("Some fields need manual review.", "Algunos campos necesitan revisión manual."));
      }
    } catch (cause) {
      const known = cause as Error & { code?: string };
      setError({ message: known.message || text("The Reel could not be processed.", "No se pudo procesar el Reel."), code: known.code });
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!draft?.importMetadata) return;
    setSaving(true);
    try {
      const existing = await recipeRepository.findBySourceUrl(uid, draft.importMetadata.canonicalUrl);
      if (existing) {
        setError({ message: text("You already saved this Reel.", "Ya has guardado este Reel."), code: "instagram_duplicate" });
        return;
      }
      if (!draft.title.trim() || draft.ingredients.length === 0 || draft.steps.length === 0) {
        setError({ message: text("Add a title, at least one ingredient and one preparation step before saving.", "Añade título, al menos un ingrediente y un paso antes de guardar.") });
        return;
      }
      const id = await recipeRepository.save(uid, draft);
      const saved = { ...draft, id };
      setDraft(saved);
      onSaved(saved);
      toast.success(text("Instagram recipe saved", "Receta de Instagram guardada"));
    } catch (cause) {
      setError({ message: cause instanceof Error ? cause.message : text("The recipe could not be saved.", "No se pudo guardar la receta.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="border-y border-border bg-card py-6" aria-labelledby="instagram-reel-heading">
      <div className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr] lg:items-start">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-primary-foreground"><Instagram className="h-5 w-5" /></span>
            <div>
              <h2 id="instagram-reel-heading" className="text-2xl font-semibold">{text("Import from Instagram Reel", "Importar desde un Reel de Instagram")}</h2>
              <p className="text-sm text-muted-foreground">{text("We analyze the public video first and use its description only when needed.", "Analizamos primero el vídeo público y usamos su descripción solo cuando hace falta.")}</p>
            </div>
          </div>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            {text("NotCooked transcribes spoken content and reads visible text. If neither the video nor its public description contains a recipe, the Reel is marked as invalid.", "NotCooked transcribe el contenido hablado y lee el texto visible. Si ni el vídeo ni su descripción pública contienen una receta, el Reel se marca como no válido.")}
          </p>
        </div>

        <div className="space-y-3">
          <Label htmlFor="instagram-reel-url">{text("Public Reel URL", "URL pública del Reel")}</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input id="instagram-reel-url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://www.instagram.com/reel/.../" aria-invalid={Boolean(error)} />
            <Button type="button" onClick={preview} disabled={loading} className="min-w-44 bg-primary text-primary-foreground">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
              {text("Create preview", "Crear vista previa")}
            </Button>
          </div>
          {error ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3" role="alert">
              <p className="text-sm text-destructive">{error.message}</p>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => onUseManual(url)}>
                {text("Enter recipe manually", "Introducir receta manualmente")}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      {draft?.importMetadata ? (
        <div className="mt-6 border-t border-border pt-6">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Badge variant="outline">{draft.importMetadata.provider}</Badge>
            {draft.importMetadata.inferredFields.map((field) => <Badge key={`inferred-${field}`} className="bg-primary/10 text-primary">{text("Inferred", "Inferido")}: {field}</Badge>)}
            {draft.importMetadata.incompleteFields.map((field) => <Badge key={`missing-${field}`} variant="destructive">{text("Review", "Revisar")}: {field}</Badge>)}
            <a href={draft.importMetadata.canonicalUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline">
              {draft.importMetadata.author ? `@${draft.importMetadata.author.replace(/^@/, "")}` : text("Original Reel", "Reel original")} <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div><Label htmlFor="instagram-title">{text("Title", "Título")}</Label><Input id="instagram-title" className="mt-2" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></div>
              <div><Label htmlFor="instagram-description">{text("Description", "Descripción")}</Label><Textarea id="instagram-description" className="mt-2 min-h-28" value={draft.summary.whatItIs} onChange={(event) => setDraft({ ...draft, summary: { ...draft.summary, whatItIs: event.target.value } })} /></div>
              <div><Label htmlFor="instagram-servings">{text("Servings", "Raciones")}</Label><Input id="instagram-servings" className="mt-2 max-w-32" type="number" min={1} max={20} value={draft.servings} onChange={(event) => setDraft({ ...draft, servings: Math.max(1, Number(event.target.value) || 1) })} /></div>
            </div>

            <div className="space-y-6">
              <div>
                <div className="mb-2 flex items-center justify-between"><p className="font-semibold">{text("Ingredients", "Ingredientes")}</p><Button type="button" size="sm" variant="outline" onClick={() => setDraft({ ...draft, ingredients: [...draft.ingredients, { name: "", quantity: 0, unit: "", substitutions: [], budgetSubstitutions: [] }] })}><Plus className="mr-1 h-4 w-4" />{text("Add", "Añadir")}</Button></div>
                <div className="space-y-2">{draft.ingredients.map((ingredient, index) => (
                  <div key={index} className="grid grid-cols-[80px_88px_1fr_40px] gap-2">
                    <Input aria-label={text("Quantity", "Cantidad")} type="number" min={0} value={ingredient.quantity} onChange={(event) => setDraft({ ...draft, ingredients: draft.ingredients.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: Math.max(0, Number(event.target.value) || 0) } : item) })} />
                    <Input aria-label={text("Unit", "Unidad")} value={ingredient.unit} onChange={(event) => setDraft({ ...draft, ingredients: draft.ingredients.map((item, itemIndex) => itemIndex === index ? { ...item, unit: event.target.value } : item) })} />
                    <Input aria-label={text("Ingredient", "Ingrediente")} value={ingredient.name} onChange={(event) => setDraft({ ...draft, ingredients: draft.ingredients.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item) })} />
                    <Button type="button" variant="ghost" size="icon" aria-label={text("Remove ingredient", "Quitar ingrediente")} onClick={() => setDraft({ ...draft, ingredients: draft.ingredients.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}</div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between"><p className="font-semibold">{text("Preparation steps", "Pasos de preparación")}</p><Button type="button" size="sm" variant="outline" onClick={() => setDraft({ ...draft, steps: [...draft.steps, { title: "", instruction: "", text: "", timeMinutes: 0, visualCue: "", timerSeconds: 0, stepIngredients: [], beginnerTip: "", commonMistake: "", visualReference: "" }] })}><Plus className="mr-1 h-4 w-4" />{text("Add", "Añadir")}</Button></div>
                <div className="space-y-2">{draft.steps.map((step, index) => (
                  <div key={index} className="flex gap-2"><span className="pt-2 text-sm font-bold text-primary">{index + 1}</span><Textarea aria-label={`${text("Step", "Paso")} ${index + 1}`} className="min-h-20" value={step.text} onChange={(event) => setDraft({ ...draft, steps: draft.steps.map((item, itemIndex) => itemIndex === index ? { ...item, text: event.target.value, instruction: event.target.value } : item) })} /><Button type="button" variant="ghost" size="icon" aria-label={text("Remove step", "Quitar paso")} onClick={() => setDraft({ ...draft, steps: draft.steps.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4" /></Button></div>
                ))}</div>
              </div>
            </div>
          </div>

          <Button type="button" className="mt-6 bg-primary text-primary-foreground" disabled={saving} onClick={save}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {text("Save imported recipe", "Guardar receta importada")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
