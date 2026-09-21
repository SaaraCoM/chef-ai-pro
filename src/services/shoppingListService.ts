import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { Ingredient } from "@/models/ingredient";
import type { Recipe } from "@/models/recipe";
import { mealPlanService, type MealPlanData } from "@/services/mealPlanService";
import { recipeRepository } from "@/repositories/recipeRepository";

type LooseQuery = PromiseLike<{ data: unknown; error: Error | null }> & {
  select: (columns?: string) => LooseQuery;
  eq: (column: string, value: unknown) => LooseQuery;
  order: (column: string, options?: { ascending?: boolean }) => LooseQuery;
  insert: (payload: unknown) => LooseQuery;
  update: (payload: unknown) => LooseQuery;
  delete: () => LooseQuery;
  maybeSingle: () => Promise<{ data: unknown; error: Error | null }>;
  single: () => Promise<{ data: Record<string, unknown>; error: Error | null }>;
};

const sb = supabase as unknown as { from: (table: string) => LooseQuery };

export type ShoppingCategory =
  | "Verduras y frutas"
  | "Carnes y pescados"
  | "Lacteos y huevos"
  | "Cereales, pasta y arroz"
  | "Legumbres"
  | "Conservas"
  | "Especias y salsas"
  | "Congelados"
  | "Bebidas"
  | "Panaderia"
  | "Otros";

export interface ShoppingList {
  id: string;
  userId: string;
  title: string;
  source: "recipe" | "weekly_plan" | "manual";
  sourceId?: string | null;
  weekStart?: string | null;
  weekEnd?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShoppingListItem {
  id: string;
  shoppingListId: string;
  userId: string;
  name: string;
  quantity: number | null;
  unit: string;
  category: ShoppingCategory;
  checked: boolean;
  sourceRecipeId?: string | null;
  sourceRecipeTitle?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShoppingListWithItems {
  list: ShoppingList;
  items: ShoppingListItem[];
}

interface NormalizedItem {
  name: string;
  quantity: number | null;
  unit: string;
  category: ShoppingCategory;
  sourceRecipeId?: string | null;
  sourceRecipeTitle?: string | null;
}

const CATEGORY_RULES: Array<{ category: ShoppingCategory; words: string[] }> = [
  { category: "Verduras y frutas", words: ["tomate", "cebolla", "ajo", "lechuga", "zanahoria", "pimiento", "manzana", "limon", "patata", "calabacin", "berenjena", "fruta", "verdura"] },
  { category: "Carnes y pescados", words: ["pollo", "ternera", "cerdo", "pavo", "salmon", "atun", "merluza", "pescado", "carne", "pechuga", "huevo de pescado"] },
  { category: "Lacteos y huevos", words: ["leche", "queso", "yogur", "mantequilla", "nata", "huevo"] },
  { category: "Cereales, pasta y arroz", words: ["arroz", "pasta", "macarron", "espagueti", "fideo", "quinoa", "cuscus", "avena", "harina"] },
  { category: "Legumbres", words: ["garbanzo", "lenteja", "alubia", "judia", "frijol"] },
  { category: "Conservas", words: ["conserva", "lata", "bote", "tomate triturado"] },
  { category: "Especias y salsas", words: ["sal", "pimienta", "aceite", "vinagre", "oregano", "comino", "pimenton", "salsa", "soja", "mostaza"] },
  { category: "Congelados", words: ["congelado", "guisante congelado", "verdura congelada"] },
  { category: "Bebidas", words: ["agua", "vino", "cerveza", "zumo", "bebida"] },
  { category: "Panaderia", words: ["pan", "tortilla", "masa", "baguette"] },
];

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function isUuid(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function rowToList(row: Record<string, unknown>): ShoppingList {
  return {
    id: asString(row.id),
    userId: asString(row.user_id),
    title: asString(row.title),
    source: asString(row.source) as ShoppingList["source"],
    sourceId: asString(row.source_id) || null,
    weekStart: asString(row.week_start) || null,
    weekEnd: asString(row.week_end) || null,
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function rowToItem(row: Record<string, unknown>): ShoppingListItem {
  return {
    id: asString(row.id),
    shoppingListId: asString(row.shopping_list_id),
    userId: asString(row.user_id),
    name: asString(row.name),
    quantity: typeof row.quantity === "number" ? row.quantity : row.quantity === null ? null : Number(row.quantity),
    unit: asString(row.unit),
    category: asString(row.category) as ShoppingCategory,
    checked: row.checked === true,
    sourceRecipeId: asString(row.source_recipe_id) || null,
    sourceRecipeTitle: asString(row.source_recipe_title) || null,
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function categorize(name: string): ShoppingCategory {
  const clean = normalizeText(name);
  for (const rule of CATEGORY_RULES) {
    for (const word of rule.words) {
      if (clean.includes(word)) return rule.category;
    }
  }
  return "Otros";
}

function ingredientToItem(ingredient: Ingredient, recipe: Recipe): NormalizedItem {
  const quantity = ingredient.quantity > 0 ? ingredient.quantity : null;
  return {
    name: ingredient.name,
    quantity,
    unit: ingredient.unit || "",
    category: categorize(ingredient.name),
    sourceRecipeId: isUuid(recipe.id) ? recipe.id : null,
    sourceRecipeTitle: recipe.title,
  };
}

function mergeItems(items: NormalizedItem[]): NormalizedItem[] {
  const merged = new Map<string, NormalizedItem>();
  const result: NormalizedItem[] = [];

  for (const item of items) {
    const key = `${normalizeText(item.name)}|${normalizeText(item.unit)}`;
    const current = merged.get(key);
    if (current && current.quantity !== null && item.quantity !== null) {
      current.quantity += item.quantity;
      if (item.sourceRecipeTitle && current.sourceRecipeTitle !== item.sourceRecipeTitle) {
        current.sourceRecipeTitle = `${current.sourceRecipeTitle ?? ""}, ${item.sourceRecipeTitle}`.replace(/^, /, "");
      }
    } else if (current && current.quantity === null && item.quantity === null) {
      if (item.sourceRecipeTitle && current.sourceRecipeTitle !== item.sourceRecipeTitle) {
        current.sourceRecipeTitle = `${current.sourceRecipeTitle ?? ""}, ${item.sourceRecipeTitle}`.replace(/^, /, "");
      }
    } else {
      const copy = { ...item };
      merged.set(key, copy);
      result.push(copy);
    }
  }

  return result;
}

function collectRecipeIds(plan: MealPlanData): string[] {
  const ids = new Set<string>();
  const days = Object.values(plan.days);
  for (const day of days) {
    const entries = [day.breakfast, day.lunch, day.dinner, day.snack];
    for (const entry of entries) {
      if (entry?.recipeId) ids.add(entry.recipeId);
      if (entry?.alt?.recipeId) ids.add(entry.alt.recipeId);
    }
  }
  return Array.from(ids);
}

export class ShoppingListService {
  private storageKey(uid: string): string {
    return `notcooked:shopping-lists:${uid}`;
  }

  private canUseStorage(): boolean {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  }

  private readLocal(uid: string): ShoppingListWithItems[] {
    if (!this.canUseStorage()) return [];
    try {
      const raw = window.localStorage.getItem(this.storageKey(uid));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed as ShoppingListWithItems[] : [];
    } catch {
      return [];
    }
  }

  private writeLocal(uid: string, lists: ShoppingListWithItems[]): void {
    if (!this.canUseStorage()) return;
    window.localStorage.setItem(this.storageKey(uid), JSON.stringify(lists));
  }

  private createLocal(uid: string, input: {
    title: string;
    source: ShoppingList["source"];
    sourceId?: string | null;
    weekStart?: string | null;
    weekEnd?: string | null;
    items: NormalizedItem[];
  }): string {
    const now = new Date().toISOString();
    const listId = newId();
    const list: ShoppingList = {
      id: listId,
      userId: uid,
      title: input.title,
      source: input.source,
      sourceId: input.sourceId ?? null,
      weekStart: input.weekStart ?? null,
      weekEnd: input.weekEnd ?? null,
      createdAt: now,
      updatedAt: now,
    };
    const items = input.items.map((item) => ({
      id: newId(),
      shoppingListId: listId,
      userId: uid,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      category: item.category,
      checked: false,
      sourceRecipeId: item.sourceRecipeId ?? null,
      sourceRecipeTitle: item.sourceRecipeTitle ?? null,
      createdAt: now,
      updatedAt: now,
    }));
    const lists = this.readLocal(uid).filter((candidate) => candidate.list.id !== listId);
    lists.unshift({ list, items });
    this.writeLocal(uid, lists);
    return listId;
  }

  private mergeLocalLists(uid: string, remote: ShoppingList[]): ShoppingList[] {
    const local = this.readLocal(uid).map((entry) => entry.list);
    const seen = new Set(remote.map((list) => list.id));
    return [...local.filter((list) => !seen.has(list.id)), ...remote];
  }

  async list(uid: string): Promise<ShoppingList[]> {
    try {
      const { data, error } = await sb
        .from("shopping_lists")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const remote = (Array.isArray(data) ? data : []).map((row) => rowToList(row as Record<string, unknown>));
      return this.mergeLocalLists(uid, remote);
    } catch {
      return this.readLocal(uid).map((entry) => entry.list);
    }
  }

  async get(uid: string, listId: string): Promise<ShoppingListWithItems | null> {
    try {
      const { data: list, error: listError } = await sb
        .from("shopping_lists")
        .select("*")
        .eq("user_id", uid)
        .eq("id", listId)
        .maybeSingle();
      if (listError) throw listError;
      if (!list) {
        return this.readLocal(uid).find((entry) => entry.list.id === listId) ?? null;
      }

      const { data: items, error: itemsError } = await sb
        .from("shopping_list_items")
        .select("*")
        .eq("user_id", uid)
        .eq("shopping_list_id", listId)
        .order("category", { ascending: true })
        .order("name", { ascending: true });
      if (itemsError) throw itemsError;

      return {
        list: rowToList(list as Record<string, unknown>),
        items: (Array.isArray(items) ? items : []).map((row) => rowToItem(row as Record<string, unknown>)),
      };
    } catch {
      return this.readLocal(uid).find((entry) => entry.list.id === listId) ?? null;
    }
  }

  async createFromRecipe(uid: string, recipe: Recipe): Promise<string> {
    const missing = recipe.fridgeContext?.prioritized
      ? recipe.studentShopping?.buyOnlyIfMissing ?? []
      : [];
    const items = missing.length > 0
      ? missing.map((label) => {
          const normalizedLabel = normalizeText(label);
          const ingredient = recipe.ingredients.find((candidate) => {
            const normalizedName = normalizeText(candidate.name);
            return normalizedLabel.includes(normalizedName) || normalizedName.includes(normalizedLabel);
          });
          return ingredient
            ? ingredientToItem(ingredient, recipe)
            : {
                name: label,
                quantity: null,
                unit: "",
                category: categorize(label),
                sourceRecipeId: isUuid(recipe.id) ? recipe.id : null,
                sourceRecipeTitle: recipe.title,
              };
        })
      : recipe.fridgeContext?.prioritized
        ? []
        : recipe.ingredients.map((ingredient) => ingredientToItem(ingredient, recipe));
    return this.create(uid, {
      title: recipe.fridgeContext?.prioritized ? `Falta para: ${recipe.title}` : `Compra: ${recipe.title}`,
      source: "recipe",
      sourceId: recipe.id ?? null,
      items,
    });
  }

  async createFromWeek(uid: string, weekStart: string): Promise<string> {
    const plan = await mealPlanService.getWeek(uid, weekStart);
    const ids = collectRecipeIds(plan);
    const recipes: Recipe[] = [];
    for (const id of ids) {
      const recipe = await recipeRepository.get(uid, id);
      if (recipe) recipes.push(recipe);
    }

    const items: NormalizedItem[] = [];
    for (const recipe of recipes) {
      for (const ingredient of recipe.ingredients) {
        items.push(ingredientToItem(ingredient, recipe));
      }
    }

    const weekEndDate = new Date(`${weekStart}T00:00:00`);
    weekEndDate.setDate(weekEndDate.getDate() + 6);

    return this.create(uid, {
      title: `Compra semanal: ${weekStart}`,
      source: "weekly_plan",
      sourceId: weekStart,
      weekStart,
      weekEnd: weekEndDate.toISOString().slice(0, 10),
      items: mergeItems(items),
    });
  }

  async createManual(uid: string): Promise<string> {
    return this.create(uid, {
      title: "Lista manual",
      source: "manual",
      sourceId: null,
      items: [],
    });
  }

  async addItem(uid: string, listId: string, item: Omit<NormalizedItem, "sourceRecipeId" | "sourceRecipeTitle">): Promise<void> {
    const localLists = this.readLocal(uid);
    const localList = localLists.find((entry) => entry.list.id === listId);
    if (localList) {
      const now = new Date().toISOString();
      localList.items.push({
        id: newId(),
        shoppingListId: listId,
        userId: uid,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        category: item.category,
        checked: false,
        sourceRecipeId: null,
        sourceRecipeTitle: null,
        createdAt: now,
        updatedAt: now,
      });
      localList.list.updatedAt = now;
      this.writeLocal(uid, localLists);
      return;
    }

    const { error } = await sb.from("shopping_list_items").insert({
      shopping_list_id: listId,
      user_id: uid,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      category: item.category,
      checked: false,
    });
    if (error) throw error;
  }

  async updateItem(uid: string, itemId: string, patch: Partial<Pick<ShoppingListItem, "name" | "quantity" | "unit" | "category" | "checked">>): Promise<void> {
    const localLists = this.readLocal(uid);
    const localList = localLists.find((entry) => entry.items.some((item) => item.id === itemId));
    if (localList) {
      const now = new Date().toISOString();
      localList.items = localList.items.map((item) => item.id === itemId ? { ...item, ...patch, updatedAt: now } : item);
      localList.list.updatedAt = now;
      this.writeLocal(uid, localLists);
      return;
    }

    const payload = {
      name: patch.name,
      quantity: patch.quantity,
      unit: patch.unit,
      category: patch.category,
      checked: patch.checked,
    };
    const { error } = await sb
      .from("shopping_list_items")
      .update(payload)
      .eq("id", itemId)
      .eq("user_id", uid);
    if (error) throw error;
  }

  async deleteItem(uid: string, itemId: string): Promise<void> {
    const localLists = this.readLocal(uid);
    const localList = localLists.find((entry) => entry.items.some((item) => item.id === itemId));
    if (localList) {
      const now = new Date().toISOString();
      localList.items = localList.items.filter((item) => item.id !== itemId);
      localList.list.updatedAt = now;
      this.writeLocal(uid, localLists);
      return;
    }

    const { error } = await sb.from("shopping_list_items").delete().eq("id", itemId).eq("user_id", uid);
    if (error) throw error;
  }

  async clear(uid: string, listId: string): Promise<void> {
    const localLists = this.readLocal(uid);
    const localList = localLists.find((entry) => entry.list.id === listId);
    if (localList) {
      localList.items = [];
      localList.list.updatedAt = new Date().toISOString();
      this.writeLocal(uid, localLists);
      return;
    }

    const { error } = await sb.from("shopping_list_items").delete().eq("shopping_list_id", listId).eq("user_id", uid);
    if (error) throw error;
  }

  async remove(uid: string, listId: string): Promise<void> {
    const localLists = this.readLocal(uid);
    if (localLists.some((entry) => entry.list.id === listId)) {
      this.writeLocal(uid, localLists.filter((entry) => entry.list.id !== listId));
      return;
    }

    const { error } = await sb.from("shopping_lists").delete().eq("id", listId).eq("user_id", uid);
    if (error) throw error;
  }

  private async create(uid: string, input: {
    title: string;
    source: ShoppingList["source"];
    sourceId?: string | null;
    weekStart?: string | null;
    weekEnd?: string | null;
    items: NormalizedItem[];
  }): Promise<string> {
    try {
      const { data: list, error: listError } = await sb
        .from("shopping_lists")
        .insert({
          user_id: uid,
          title: input.title,
          source: input.source,
          source_id: input.sourceId ?? null,
          week_start: input.weekStart ?? null,
          week_end: input.weekEnd ?? null,
        })
        .select("id")
        .single();
      if (listError) throw listError;

      if (input.items.length > 0) {
        const rows = input.items.map((item) => ({
          shopping_list_id: asString(list.id),
          user_id: uid,
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          category: item.category,
          checked: false,
          source_recipe_id: isUuid(item.sourceRecipeId) ? item.sourceRecipeId : null,
          source_recipe_title: item.sourceRecipeTitle ?? null,
          metadata: {} as Json,
        }));
        const { error: itemsError } = await sb.from("shopping_list_items").insert(rows);
        if (itemsError) {
          await sb.from("shopping_lists").delete().eq("id", asString(list.id)).eq("user_id", uid);
          throw itemsError;
        }
      }

      return asString(list.id);
    } catch {
      return this.createLocal(uid, input);
    }
  }
}

export const shoppingListService = new ShoppingListService();
