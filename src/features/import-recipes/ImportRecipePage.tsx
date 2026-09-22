import { useEffect, useRef, useState } from "react";
import {
  CalendarPlus,
  Camera,
  ChefHat,
  ExternalLink,
  FileImage,
  FileText,
  Instagram,
  Loader2,
  Save,
  ShieldCheck,
  ShoppingBasket,
  Upload,
  Video,
  Youtube,
  X,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/features/auth/authStore";
import { DailyQuotaDialog } from "@/features/freemium/DailyQuotaDialog";
import { UsageStatusCard } from "@/features/freemium/UsageStatusCard";
import { useInvalidateUsage, useUsageLimits } from "@/features/freemium/useUsageLimits";
import { importRecipeService } from "@/services/importRecipeService";
import { recipeRepository } from "@/repositories/recipeRepository";
import { shoppingListService } from "@/services/shoppingListService";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { tutorialRecipeCache, TUTORIAL_TIKTOK_URL } from "@/features/onboarding/tutorialRecipeCache";
import { profileService } from "@/services/profileService";
import type { Recipe } from "@/models/recipe";
import { Seo } from "@/components/Seo";
import { analyticsService } from "@/services/analyticsService";
import { useTranslation } from "@/i18n/LanguageProvider";
import { InstagramReelImporter } from "./InstagramReelImporter";
import { requestStepVisuals } from "@/services/stepVisualService";
import { recipeImageStorageService } from "@/services/recipeImageStorageService";

const MAX_IMAGE_SIZE_MB = 8;
const MAX_PDF_SIZE_MB = 10;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read the image"));
    reader.readAsDataURL(file);
  });
}

export default function ImportRecipePage() {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const setProfile = useAuthStore((state) => state.setProfile);
  const setHasCompletedOnboarding = useAuthStore((state) => state.setHasCompletedOnboarding);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const setRecipe = useRecipeStore((state) => state.setRecipe);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const sharedImportHandledRef = useRef(false);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [documentDataUrl, setDocumentDataUrl] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [coverLoading, setCoverLoading] = useState(false);
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [imported, setImported] = useState<Recipe[]>([]);
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const usage = useUsageLimits();
  const invalidateUsage = useInvalidateUsage();
  const isImportTutorial = searchParams.get("tutorial") === "import" || tutorialOpen;
  const tutorialUrlReady = url.trim().replace(/\/$/, "") === TUTORIAL_TIKTOK_URL.replace(/\/$/, "");
  const { text: localText, language } = useTranslation();
  const isSharedImport = searchParams.has("url") || searchParams.has("text") || searchParams.has("title");

  useEffect(() => {
    if (!isSharedImport || sharedImportHandledRef.current) return;
    sharedImportHandledRef.current = true;
    const sharedUrl = searchParams.get("url")?.trim() ?? "";
    const sharedTitle = searchParams.get("title")?.trim() ?? "";
    const sharedText = searchParams.get("text")?.trim() ?? "";
    const embeddedUrl = sharedText.match(/https?:\/\/[^\s]+/i)?.[0]?.replace(/[),.;]+$/, "") ?? "";
    const importUrl = sharedUrl || embeddedUrl;
    setUrl(importUrl);
    setText([sharedTitle, sharedText].filter(Boolean).join("\n\n"));
    let importSource = "shared_text";
    try {
      if (importUrl) importSource = new URL(importUrl).hostname;
    } catch {
      importSource = "shared_url";
    }
    analyticsService.capture("share_import_started", {
      import_source: importSource,
      user_state: user ? "authenticated" : "anonymous",
    });
    toast.info("Shared recipe received. Review it and start the import.");
  }, [isSharedImport, searchParams, user]);

  const loadImported = async () => {
    if (!user) return;
    try {
      const recipes = await recipeRepository.list(user.uid);
      setImported(recipes.filter((recipe) => recipe.source === "imported"));
    } catch {
      toast.error(localText("Could not load imported recipes", "No se pudieron cargar las recetas importadas"));
    }
  };

  useEffect(() => {
    void loadImported();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  useEffect(() => {
    if (!user) return;
    const pendingKey = `notcooked-import-tutorial-pending-${user.uid}`;
    if (searchParams.get("tutorial") === "import" || localStorage.getItem(pendingKey) === "true") {
      setTutorialOpen(true);
      setUrl("");
      setText("");
      setImageDataUrl("");
      setImageName("");
      setDocumentDataUrl("");
      setDocumentName("");
    }
  }, [searchParams, user]);

  const handleImage = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(localText("The file must be an image.", "El archivo debe ser una imagen."));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      toast.error(localText(`The image must be under ${MAX_IMAGE_SIZE_MB} MB.`, `La imagen debe pesar menos de ${MAX_IMAGE_SIZE_MB} MB.`));
      return;
    }
    try {
      setImageDataUrl(await fileToDataUrl(file));
      setImageName(file.name);
      setDocumentDataUrl("");
      setDocumentName("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : localText("Could not read the image", "No se pudo leer la imagen"));
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      if (file.size > MAX_PDF_SIZE_MB * 1024 * 1024) {
        toast.error(localText(`The PDF must be under ${MAX_PDF_SIZE_MB} MB.`, `El PDF debe pesar menos de ${MAX_PDF_SIZE_MB} MB.`));
        return;
      }
      try {
        setDocumentDataUrl(await fileToDataUrl(file));
        setDocumentName(file.name);
        setImageDataUrl("");
        setImageName("");
      } catch {
        toast.error(localText("Could not read the PDF.", "No se pudo leer el PDF."));
      }
      return;
    }
    await handleImage(file);
  };

  const clearSelectedFile = () => {
    setImageDataUrl("");
    setImageName("");
    setDocumentDataUrl("");
    setDocumentName("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleCover = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      toast.error(localText("Choose an image under 8 MB.", "Elige una imagen de menos de 8 MB."));
      return;
    }
    try {
      const coverImageUrl = await fileToDataUrl(file);
      setDraft((current) => current ? { ...current, coverImageUrl } : current);
    } catch {
      toast.error(localText("Could not read the cover image.", "No se pudo leer la imagen de portada."));
    }
  };

  const choosePexelsCover = async () => {
    if (!draft) return;
    setCoverLoading(true);
    try {
      const visuals = await requestStepVisuals("photos", draft.title, draft.ingredients.slice(0, 8).map((item) => item.name), "es");
      if (!visuals[0]?.url) throw new Error("No se encontró una imagen de portada.");
      setDraft({ ...draft, coverImageUrl: visuals[0].url });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : localText("Pexels is unavailable.", "Pexels no está disponible."));
    } finally {
      setCoverLoading(false);
    }
  };

  const parse = async () => {
    if (!url.trim() && !text.trim() && !imageDataUrl && !documentDataUrl) {
      toast.error(localText("Add a recipe URL, text, photo or PDF", "Añade una URL, texto, foto o PDF de la receta"));
      return;
    }
    if (isImportTutorial) {
      if (!tutorialUrlReady) {
        toast.info("Pega el enlace de TikTok del tutorial para continuar.");
        return;
      }
      setLoading(true);
      try {
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        const recipe = tutorialRecipeCache.getTikTokImportRecipe();
        setDraft(recipe);
        setRecipe(recipe);
        if (user) {
          localStorage.removeItem(`notcooked-import-tutorial-pending-${user.uid}`);
        }
        if (user && profile) {
          setHasCompletedOnboarding(true);
          const updated = await profileService.completeAppTutorial(user.uid, profile.preferences);
          if (updated) setProfile(updated);
        }
        setTutorialOpen(false);
        setSearchParams({}, { replace: true });
        toast.success(localText("Recipe loaded from cache. Review it before saving.", "Receta importada desde cache. Revísala antes de guardar."));
      } catch {
        toast.error(localText("Could not load the tutorial import.", "No se pudo cargar la importación del tutorial."));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (usage.error) {
      toast.error("No se pudo comprobar el consumo de hoy. Reinténtalo.");
      return;
    }
    if (!usage.canGenerate) {
      setPremiumOpen(true);
      return;
    }
    setLoading(true);
    try {
      const recipe = await importRecipeService.parse({
        url: url.trim() || undefined,
        text: text.trim() || undefined,
        imageDataUrl: imageDataUrl || undefined,
        documentDataUrl: documentDataUrl || undefined,
        language: "es",
        functionalDiversity: profile?.preferences.functionalDiversity === true,
      });
      setDraft(recipe);
      analyticsService.capture("recipe_imported", {
        language: "es",
        import_source: isSharedImport ? "web_share_target" : documentDataUrl ? "pdf" : imageDataUrl ? "image" : url ? "url" : "text",
        user_state: usage.isPremium ? "premium" : "free",
      });
      analyticsService.capture("recipe_translated", {
        language: "es",
        import_source: isSharedImport ? "web_share_target" : "manual_import",
      });
      invalidateUsage();
      toast.success(localText("Recipe interpreted. Review it before saving.", "Receta interpretada. Revísala antes de guardar."));
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes("limite diario")) {
        setPremiumOpen(true);
      }
      toast.error(error instanceof Error ? error.message : localText("The recipe could not be read automatically.", "No se ha podido leer automáticamente la receta."));
      if (isSharedImport) {
        analyticsService.capture("share_import_failed", {
          import_source: url ? "url" : "shared_text",
          failure_stage: "parse",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!user || !draft) return;
    setSaving(true);
    try {
      const coverImageUrl = draft.coverImageUrl ? await recipeImageStorageService.persist(draft.coverImageUrl) : draft.coverImageUrl;
      const prepared = { ...draft, coverImageUrl, imageUrl: coverImageUrl ?? draft.imageUrl };
      const id = await recipeRepository.save(user.uid, prepared);
      const saved = { ...prepared, id };
      setDraft(saved);
      setRecipe(saved);
      await loadImported();
      if (isSharedImport) {
        analyticsService.capture("share_import_completed", {
          language: "es",
          import_source: "web_share_target",
        });
      }
      toast.success(localText("Recipe imported successfully", "Receta importada correctamente"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : localText("Could not save the recipe", "No se pudo guardar la receta"));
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
      toast.success(localText("Shopping list generated", "Lista de la compra generada"));
      navigate(`/shopping-list?list=${id}`);
    } catch {
      toast.error(localText("Could not generate the shopping list", "No se pudo generar la lista de compra"));
    }
  };

  return (
    <div className="space-y-10 pb-10">
      <Seo title={localText("Import recipe - NotCooked", "Importar receta - NotCooked")} description={localText("Import recipes from YouTube, Instagram, Facebook, PDF, text or photo.", "Importa recetas desde YouTube, Instagram, Facebook, PDF, texto o foto.")} path="/import" noIndex />

      {user ? (
        <InstagramReelImporter
          uid={user.uid}
          language={language}
          onSaved={(recipe) => { setRecipe(recipe); void loadImported(); }}
          onUseManual={(reelUrl) => {
            setUrl(reelUrl);
            setText("");
            toast.info(localText("Complete the recipe text below.", "Completa el texto de la receta más abajo."));
          }}
        />
      ) : null}

      <section className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        <div>
          <p className="mb-3 text-sm font-semibold text-primary">{localText("Import recipe", "Importar receta")}</p>
          <h1 className="max-w-[11ch] text-4xl font-semibold leading-none text-foreground sm:text-5xl">
            {localText("Bring any recipe into your kitchen", "Trae cualquier receta a tu cocina")}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
            {localText("Paste a public video link or upload a PDF or photo. NotCooked turns it into ingredients and editable steps.", "Pega un vídeo público o sube un PDF o una foto. NotCooked lo convierte en ingredientes y pasos editables.")}
          </p>
        </div>

        <div className="border-y border-border py-5">
          <div className="grid gap-4">
            <UsageStatusCard />
            <div aria-label={localText("Supported sources", "Fuentes compatibles")} className="grid grid-cols-4 gap-2">
              {[
                { label: "YouTube", icon: Youtube, className: "text-red-600" },
                { label: "Instagram", icon: Instagram, className: "text-fuchsia-600" },
                { label: "Facebook", icon: Video, className: "text-blue-600" },
                { label: "PDF", icon: FileText, className: "text-primary" },
              ].map(({ label, icon: Icon, className }) => (
                <div key={label} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card px-2 py-3 text-center text-xs font-bold">
                  <Icon aria-hidden="true" className={`h-5 w-5 ${className}`} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {localText("Public links or a PDF document.", "Enlaces públicos o un documento PDF.")}
            </p>
            {isImportTutorial ? (
              <div className="tutorial-guide-panel rounded-2xl border border-primary/30 bg-card p-4 shadow-soft">
                <p className="font-extrabold text-primary">{localText("Tutorial: import a recipe", "Tutorial: importar una receta")}</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {localText("Paste this TikTok link to simulate importing. The recipe is cached and will not call AI.", "Pega este enlace de TikTok para simular la importación. La receta ya está preparada en cache y no llamará a la IA.")}
                </p>
                <button
                  type="button"
                  onClick={() => setUrl(TUTORIAL_TIKTOK_URL)}
                  className="tutorial-button-glow mt-3 rounded-xl border border-primary bg-primary px-4 py-2 text-left text-sm font-black text-primary-foreground"
                >
                  {TUTORIAL_TIKTOK_URL}
                </button>
              </div>
            ) : null}
            <Input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder={localText("Paste a YouTube, Instagram or Facebook link", "Pega un enlace de YouTube, Instagram o Facebook")}
              aria-label={localText("Recipe or video URL", "URL de receta o vídeo")}
            />
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={localText("Paste the full text, video caption or legacy JSON here", "Pega aquí el texto completo, caption de vídeo o JSON antiguo")}
              className="min-h-36"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => void handleImage(event.target.files?.[0])}
            />
            <div className="flex flex-col gap-3 border border-dashed border-border bg-card p-4 sm:flex-row sm:items-center">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                {documentDataUrl ? <FileText className="h-5 w-5" /> : imageDataUrl ? <FileImage className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{documentName || imageName || localText("Upload a PDF or recipe photo", "Sube un PDF o una foto de la receta")}</p>
                <p className="text-sm text-muted-foreground">{localText(`PDF up to ${MAX_PDF_SIZE_MB} MB · image up to ${MAX_IMAGE_SIZE_MB} MB.`, `PDF hasta ${MAX_PDF_SIZE_MB} MB · imagen hasta ${MAX_IMAGE_SIZE_MB} MB.`)}</p>
              </div>
              <div className="flex gap-2">
                {imageDataUrl || documentDataUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="rounded-xl"
                    onClick={clearSelectedFile}
                    aria-label={localText("Remove selected file", "Quitar archivo seleccionado")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                ) : null}
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => cameraInputRef.current?.click()}>
                  <Camera className="mr-2 h-4 w-4" />
                  {localText("Take photo", "Hacer foto")}
                </Button>
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="mr-2 h-4 w-4" />
                  {localText("Upload file", "Subir archivo")}
                </Button>
              </div>
            </div>
            {imageDataUrl ? (
              <img src={imageDataUrl} alt={localText("Imported recipe preview", "Previsualización de receta importada")} className="max-h-64 w-full object-cover" />
            ) : null}
            <div className="flex items-start gap-2 rounded-2xl border border-green-600/20 bg-green-600/5 p-3 text-sm text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-green-700" />
              <p>{localText("We only use public content. Review the recipe before saving it.", "Solo usamos contenido público. Revisa la receta antes de guardarla.")}</p>
            </div>

            <Button onClick={parse} disabled={loading || usage.loading} className="h-12 rounded-2xl bg-primary text-primary-foreground">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isImportTutorial ? localText("Import tutorial TikTok", "Importar TikTok del tutorial") : localText("Interpret recipe", "Interpretar receta")}
            </Button>
          </div>
        </div>
      </section>

      {draft && (
        <section className="grid gap-6 border-y border-border py-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="mb-2 flex items-center gap-2 font-semibold">
              <ChefHat className="h-5 w-5 text-primary" />
              {localText("Review before saving", "Revisión antes de guardar")}
            </p>
            <p className="text-sm leading-6 text-muted-foreground">
              {localText("Adjust the title, summary, servings and time before saving it.", "Ajusta título, resumen, raciones y tiempo antes de guardarla en tus recetas.")}
            </p>
          </div>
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
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold">{localText("Detected ingredients", "Ingredientes detectados")}</p>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {draft.ingredients.map((ingredient, index) => (
                    <li key={index} className="border-b border-border pb-2">{ingredient.quantity || localText("to taste", "al gusto")} {ingredient.unit} {ingredient.name}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">{localText("Detected steps", "Pasos detectados")}</p>
                <ol className="space-y-2 text-sm text-muted-foreground">
                  {draft.steps.map((step, index) => (
                    <li key={index} className="border-b border-border pb-2">{index + 1}. {step.text}</li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="space-y-3 border-t border-border pt-4">
              <p className="text-sm font-semibold">{localText("Recipe cover", "Portada de la receta")}</p>
              {draft.coverImageUrl ? <img src={draft.coverImageUrl} alt={localText("Selected recipe cover", "Portada seleccionada de la receta")} className="h-44 w-full object-cover" /> : null}
              <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void handleCover(event.target.files?.[0])} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => coverInputRef.current?.click()}>
                  <Upload className="mr-2 h-4 w-4" />{localText("Upload cover", "Subir portada")}
                </Button>
                <Button type="button" variant="outline" onClick={() => void choosePexelsCover()} disabled={coverLoading}>
                  {coverLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileImage className="mr-2 h-4 w-4" />}
                  {localText("Choose from Pexels", "Elegir de Pexels")}
                </Button>
              </div>
            </div>
            <Button onClick={save} disabled={saving} className="h-11 rounded-2xl bg-primary text-primary-foreground">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {localText("Save imported recipe", "Guardar receta importada")}
            </Button>
          </div>
        </section>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">{localText("My imported recipes", "Mis recetas importadas")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{localText("External recipes already converted to NotCooked.", "Recetas externas ya convertidas a NotCooked.")}</p>
          </div>
        </div>
        {imported.length === 0 ? (
          <p className="border-y border-border py-5 text-sm text-muted-foreground">{localText("You have not saved any imported recipes yet.", "Aún no has guardado recetas importadas.")}</p>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {imported.map((recipe) => (
              <article key={recipe.id} className="py-5">
                <div className="font-semibold">{recipe.title}</div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{recipe.summary.whatItIs}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => openRecipe(recipe)}>
                    <ChefHat className="mr-2 h-4 w-4" />
                    {localText("Cook", "Cocinar")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void createShoppingList(recipe)}>
                    <ShoppingBasket className="mr-2 h-4 w-4" />
                    {localText("Shopping", "Compra")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => navigate("/planner")}>
                    <CalendarPlus className="mr-2 h-4 w-4" />
                    Planner
                  </Button>
                  {recipe.sourceUrl && (
                    <Button size="sm" variant="ghost" asChild>
                      <a href={recipe.sourceUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="mr-2 h-4 w-4" />
                        {localText("Source", "Fuente")}
                      </a>
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <DailyQuotaDialog open={premiumOpen} onOpenChange={setPremiumOpen} />
    </div>
  );
}
