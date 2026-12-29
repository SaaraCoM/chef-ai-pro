import { useEffect, useRef, useState } from "react";
import { Check, Loader2, MessageSquareText, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuthStore } from "@/features/auth/authStore";
import { useRecipeStore } from "@/features/recipe-view/recipeStore";
import { recipeRepository } from "@/repositories/recipeRepository";
import { recipeAdjustService, type AdjustChatMessage } from "@/services/recipeAdjustService";
import type { Recipe } from "@/models/recipe";
import { cn } from "@/lib/utils";

const QUICK_PROMPTS = [
  "Está muy ácido",
  "Me sobra cantidad",
  "Está muy salado",
  "Me falta un ingrediente",
  "Menos picante",
  "Quedó muy líquido",
];

interface MessageItem extends AdjustChatMessage {
  id: string;
  pendingRecipe?: Recipe | null;
  applied?: boolean;
}

export function RecipeAdjustChat({
  recipe,
  floating = false,
  onRecipeApplied,
}: {
  recipe: Recipe;
  floating?: boolean;
  onRecipeApplied?: (updated: Recipe) => void;
}) {
  const user = useAuthStore((s) => s.user);
  const setRecipe = useRecipeStore((s) => s.setRecipe);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Dime qué necesitas ajustar mientras cocinas (demasiado ácido, salado, sobra cantidad, falta un ingrediente…) y te adapto la receta en vivo.",
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (textOverride?: string) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading) return;

    const userMsg: MessageItem = {
      id: `u-${Date.now()}`,
      role: "user",
      content: prompt,
    };
    const history: AdjustChatMessage[] = messages
      .filter((m) => m.id !== "welcome")
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const result = await recipeAdjustService.adjust(recipe, prompt, history);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: result.reply,
          pendingRecipe: result.updatedRecipe,
          applied: false,
        },
      ]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "No se pudo ajustar la receta";
      toast.error(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: `No pude aplicar el ajuste ahora mismo: ${msg}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const applyUpdate = async (messageId: string, updated: Recipe) => {
    setRecipe(updated);
    onRecipeApplied?.(updated);

    if (user && updated.id) {
      try {
        await recipeRepository.save(user.uid, updated);
        toast.success("Receta ajustada y guardada");
      } catch {
        toast.success("Receta ajustada (recuerda guardarla)");
      }
    } else {
      toast.success("Receta ajustada");
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, applied: true } : m)),
    );
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {floating ? (
          <Button
            type="button"
            className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 h-12 rounded-full gradient-primary px-4 text-primary-foreground shadow-elegant transition-transform hover:scale-[1.03] md:bottom-6 md:right-6"
            aria-label="Ajustar receta con IA"
          >
            <MessageSquareText className="mr-2 h-4 w-4" />
            Ajustar receta
          </Button>
        ) : (
          <Button type="button" variant="outline">
            <Sparkles className="mr-2 h-4 w-4 text-primary" />
            Ajustar con IA
          </Button>
        )}
      </SheetTrigger>

      <SheetContent side="right" className="flex w-full flex-col p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border/60 bg-secondary/40 px-5 py-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-primary" />
            Chef IA en vivo
          </SheetTitle>
          <SheetDescription className="line-clamp-1">
            Ajustando «{recipe.title}»
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col gap-2",
                msg.role === "user" ? "items-end" : "items-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                  msg.role === "user"
                    ? "gradient-primary text-primary-foreground"
                    : "border border-border/70 bg-card text-foreground",
                )}
              >
                {msg.content}
              </div>
              {msg.pendingRecipe && (
                <Button
                  type="button"
                  size="sm"
                  variant={msg.applied ? "secondary" : "default"}
                  disabled={msg.applied}
                  onClick={() => void applyUpdate(msg.id, msg.pendingRecipe!)}
                  className={cn(
                    "h-8 rounded-full text-xs",
                    !msg.applied && "gradient-primary text-primary-foreground",
                  )}
                >
                  <Check className="mr-1.5 h-3.5 w-3.5" />
                  {msg.applied ? "Cambios aplicados" : "Aplicar cambios a la receta"}
                </Button>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              Ajustando ingredientes y pasos…
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-border/60 bg-background/95 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(chip)}
                className="rounded-full border border-border bg-secondary/50 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ej: me quedó muy ácido, ¿cómo lo corrijo?"
              disabled={loading}
              maxLength={800}
            />
            <Button
              type="submit"
              size="icon"
              disabled={loading || !input.trim()}
              aria-label="Enviar mensaje"
              className="shrink-0 gradient-primary text-primary-foreground"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
