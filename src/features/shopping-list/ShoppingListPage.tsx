import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Clipboard, Eye, EyeOff, Loader2, Plus, RefreshCw, ShoppingBasket, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthStore } from "@/features/auth/authStore";
import {
  shoppingListService,
  type ShoppingCategory,
  type ShoppingList,
  type ShoppingListItem,
  type ShoppingListWithItems,
} from "@/services/shoppingListService";
import { Seo } from "@/components/Seo";
import { useTranslation } from "@/i18n/LanguageProvider";
import { localizeDomainLabel } from "@/i18n/domainLabels";

const CATEGORIES: ShoppingCategory[] = [
  "Verduras y frutas",
  "Carnes y pescados",
  "Lacteos y huevos",
  "Cereales, pasta y arroz",
  "Legumbres",
  "Conservas",
  "Especias y salsas",
  "Congelados",
  "Bebidas",
  "Panaderia",
  "Otros",
];

function formatItem(item: ShoppingListItem, amountToTaste: string): string {
  const amount = item.quantity === null ? amountToTaste : `${item.quantity} ${item.unit}`.trim();
  return `${item.name} - ${amount}`;
}

export default function ShoppingListPage() {
  const user = useAuthStore((state) => state.user);
  const { language, text } = useTranslation();
  const [searchParams] = useSearchParams();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [current, setCurrent] = useState<ShoppingListWithItems | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [manualName, setManualName] = useState("");
  const [hideChecked, setHideChecked] = useState(false);

  const grouped = useMemo(() => {
    const groups = new Map<ShoppingCategory, ShoppingListItem[]>();
    for (const category of CATEGORIES) groups.set(category, []);
    for (const item of current?.items ?? []) {
      if (hideChecked && item.checked) continue;
      const bucket = groups.get(item.category) ?? [];
      bucket.push(item);
      groups.set(item.category, bucket);
    }
    return CATEGORIES.map((category) => ({ category, items: groups.get(category) ?? [] })).filter((group) => group.items.length > 0);
  }, [current, hideChecked]);

  const progress = useMemo(() => {
    const items = current?.items ?? [];
    const total = items.length;
    const checked = items.filter((item) => item.checked).length;
    const percent = total === 0 ? 0 : Math.round((checked / total) * 100);
    return { total, checked, percent };
  }, [current]);

  const loadLists = async (preferredId?: string) => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await shoppingListService.list(user.uid);
      setLists(data);
      const nextId = preferredId ?? searchParams.get("list") ?? selectedId ?? data[0]?.id ?? "";
      setSelectedId(nextId);
      if (nextId) {
        const list = await shoppingListService.get(user.uid, nextId);
        setCurrent(list);
      } else {
        setCurrent(null);
      }
    } catch {
      toast.error(text("Shopping lists could not be loaded", "No se pudieron cargar las listas de compra"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const selectList = async (id: string) => {
    if (!user) return;
    setSelectedId(id);
    setLoading(true);
    try {
      setCurrent(await shoppingListService.get(user.uid, id));
    } catch {
      toast.error(text("The list could not be opened", "No se pudo abrir la lista"));
    } finally {
      setLoading(false);
    }
  };

  const createManual = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const id = await shoppingListService.createManual(user.uid);
      toast.success(text("List created", "Lista creada"));
      await loadLists(id);
    } catch {
      toast.error(text("The list could not be created", "No se pudo crear la lista"));
    } finally {
      setSaving(false);
    }
  };

  const addManualItem = async () => {
    if (!user || !current || !manualName.trim()) return;
    setSaving(true);
    try {
      await shoppingListService.addItem(user.uid, current.list.id, {
        name: manualName.trim(),
        quantity: null,
        unit: "",
        category: "Otros",
      });
      setManualName("");
      await selectList(current.list.id);
    } catch {
      toast.error(text("The ingredient could not be added", "No se pudo añadir el ingrediente"));
    } finally {
      setSaving(false);
    }
  };

  const updateItem = async (item: ShoppingListItem, patch: Partial<ShoppingListItem>) => {
    if (!user) return;
    const previous = current;
    if (current) {
      setCurrent({
        ...current,
        items: current.items.map((candidate) => candidate.id === item.id ? { ...candidate, ...patch } : candidate),
      });
    }
    try {
      await shoppingListService.updateItem(user.uid, item.id, patch);
    } catch {
      setCurrent(previous);
      toast.error(text("The ingredient could not be updated", "No se pudo actualizar el ingrediente"));
    }
  };

  const deleteItem = async (item: ShoppingListItem) => {
    if (!user || !current) return;
    try {
      await shoppingListService.deleteItem(user.uid, item.id);
      setCurrent({ ...current, items: current.items.filter((candidate) => candidate.id !== item.id) });
    } catch {
      toast.error(text("Could not delete", "No se pudo eliminar"));
    }
  };

  const clear = async () => {
    if (!user || !current) return;
    setSaving(true);
    try {
      await shoppingListService.clear(user.uid, current.list.id);
      await selectList(current.list.id);
      toast.success(text("List cleared", "Lista vaciada"));
    } catch {
      toast.error(text("The list could not be cleared", "No se pudo vaciar la lista"));
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    if (!current) return;
    const clipboardText = grouped
      .map((group) => `${localizeDomainLabel(group.category, language)}\n${group.items.map((item) => `- ${formatItem(item, text("amount to taste", "cantidad al gusto"))}`).join("\n")}`)
      .join("\n\n");
    await navigator.clipboard.writeText(clipboardText);
    toast.success(text("List copied to clipboard", "Lista copiada al portapapeles"));
  };

  return (
    <div className="space-y-6">
      <Seo title={text("Shopping list - NotCooked", "Lista de la compra - NotCooked")} description={text("Manage shopping lists from recipes and weekly plans.", "Gestiona listas de compra desde recetas y planes semanales.")} path="/shopping-list" noIndex />
      <PageHeader
        title={text("Shopping list", "Lista de la compra")}
        subtitle={text("Ingredients grouped by category that you can edit and check off.", "Ingredientes agrupados por categoría, editables y marcables.")}
        actions={
          <>
            <Button variant="outline" onClick={createManual} disabled={saving}>
              <Plus className="mr-2 h-4 w-4" /> {text("New list", "Nueva lista")}
            </Button>
            <Button variant="outline" onClick={() => void loadLists(selectedId)} disabled={loading}>
              <RefreshCw className="mr-2 h-4 w-4" /> {text("Refresh", "Actualizar")}
            </Button>
          </>
        }
      />

      <SectionCard title={text("Saved lists", "Listas guardadas")} icon={<ShoppingBasket className="h-5 w-5" />}>
        {lists.length === 0 ? (
          <p className="text-sm text-muted-foreground">{text("You do not have any lists yet. Generate one from a recipe or the weekly planner.", "Todavía no tienes listas. Puedes generarlas desde una receta o desde el planner semanal.")}</p>
        ) : (
          <Select value={selectedId} onValueChange={(value) => void selectList(value)}>
            <SelectTrigger><SelectValue placeholder={text("Choose a list", "Elige una lista")} /></SelectTrigger>
            <SelectContent>
              {lists.map((list) => <SelectItem key={list.id} value={list.id}>{list.title}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </SectionCard>

      <SectionCard
        title={current?.list.title ?? text("No list selected", "Sin lista seleccionada")}
        actions={current ? (
          <>
            <Button variant="outline" size="sm" onClick={() => setHideChecked(!hideChecked)}>
              {hideChecked ? <Eye className="mr-2 h-4 w-4" /> : <EyeOff className="mr-2 h-4 w-4" />}
              {hideChecked ? text("Show checked", "Mostrar marcados") : text("Hide checked", "Ocultar marcados")}
            </Button>
            <Button variant="outline" size="sm" onClick={copy}><Clipboard className="mr-2 h-4 w-4" /> {text("Copy", "Copiar")}</Button>
            <Button variant="outline" size="sm" onClick={clear} disabled={saving}><Trash2 className="mr-2 h-4 w-4" /> {text("Clear", "Vaciar")}</Button>
          </>
        ) : null}
      >
        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> {text("Loading...", "Cargando...")}
          </div>
        ) : !current ? (
          <p className="text-sm text-muted-foreground">{text("Select or create a list.", "Selecciona o crea una lista.")}</p>
        ) : (
          <div className="space-y-5">
            <div className="border-y border-border/80 bg-card/70 py-4 sm:border sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">{text("Shopping progress", "Progreso de compra")}</span>
                <span className="text-muted-foreground">{progress.checked}/{progress.total} {text("checked", "marcados")}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)]"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Input value={manualName} onChange={(event) => setManualName(event.target.value)} placeholder={text("Add ingredient manually", "Añadir ingrediente manual")} />
              <Button onClick={addManualItem} disabled={saving || !manualName.trim()}><Plus className="h-4 w-4" /></Button>
            </div>

            {grouped.length === 0 ? (
              <p className="text-sm text-muted-foreground">{hideChecked && progress.total > 0 ? text("All visible ingredients are checked.", "Todos los ingredientes visibles están marcados.") : text("The list is empty.", "La lista está vacía.")}</p>
            ) : grouped.map((group) => (
              <div key={group.category}>
                <h3 className="mb-2 text-sm font-semibold">{localizeDomainLabel(group.category, language)}</h3>
                <div className="space-y-2">
                  {group.items.map((item) => (
                    <div key={item.id} className="grid gap-2 border-b border-border/80 bg-card/60 py-3 sm:grid-cols-[auto_1fr_90px_110px_170px_auto] sm:items-center sm:border sm:p-3">
                      <Button variant={item.checked ? "default" : "outline"} size="icon" onClick={() => void updateItem(item, { checked: !item.checked })}>
                        <Check className="h-4 w-4" />
                      </Button>
                      <Input value={item.name} onChange={(event) => void updateItem(item, { name: event.target.value })} className={item.checked ? "line-through opacity-60" : ""} />
                      <Input
                        type="number"
                        value={item.quantity ?? ""}
                        placeholder={text("to taste", "al gusto")}
                        onChange={(event) => void updateItem(item, { quantity: event.target.value ? Number(event.target.value) : null })}
                      />
                      <Input value={item.unit} onChange={(event) => void updateItem(item, { unit: event.target.value })} placeholder={text("unit", "unidad")} />
                      <Select value={item.category} onValueChange={(value) => void updateItem(item, { category: value as ShoppingCategory })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CATEGORIES.map((category) => <SelectItem key={category} value={category}>{localizeDomainLabel(category, language)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button variant="ghost" size="icon" onClick={() => void deleteItem(item)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
