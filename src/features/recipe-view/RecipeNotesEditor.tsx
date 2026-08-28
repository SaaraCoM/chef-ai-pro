import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/i18n/LanguageProvider";

const MAX_NOTES_LENGTH = 2_000;

interface RecipeNotesEditorProps {
  initialNotes: string;
  saving: boolean;
  onSave: (notes: string) => Promise<void>;
}

export function RecipeNotesEditor({ initialNotes, saving, onSave }: RecipeNotesEditorProps) {
  const { text } = useTranslation();
  const [notes, setNotes] = useState(initialNotes);

  useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);

  const isDirty = notes !== initialNotes;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isDirty || saving) return;
    await onSave(notes);
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label className="text-sm font-semibold" htmlFor="recipe-personal-notes">
          {text("Your personal notes", "Tus notas personales")}
        </label>
        <Textarea
          id="recipe-personal-notes"
          value={notes}
          maxLength={MAX_NOTES_LENGTH}
          rows={6}
          disabled={saving}
          aria-describedby="recipe-notes-help recipe-notes-counter"
          className="min-h-36 resize-y rounded-xl"
          placeholder={text(
            "Write down changes, results, or ideas for next time...",
            "Escribe aqu\u00ed tus cambios, resultados o ideas para la pr\u00f3xima vez...",
          )}
          onChange={(event) => setNotes(event.target.value)}
        />
        <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p id="recipe-notes-help">
            {text(
              "Only you can see these notes. Save them before leaving the recipe.",
              "Solo t\u00fa puedes ver estas notas. Gu\u00e1rdalas antes de salir de la receta.",
            )}
          </p>
          <span id="recipe-notes-counter" aria-live="polite">{notes.length}/{MAX_NOTES_LENGTH}</span>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
          {!isDirty ? <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" /> : null}
          {isDirty
            ? text("Unsaved changes", "Cambios sin guardar")
            : text("Saved", "Guardado")}
        </p>
        <Button type="submit" disabled={!isDirty || saving} className="w-full sm:w-auto">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="mr-2 h-4 w-4" aria-hidden="true" />}
          {saving ? text("Saving...", "Guardando...") : text("Save note", "Guardar nota")}
        </Button>
      </div>
    </form>
  );
}
