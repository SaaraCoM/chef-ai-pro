import { supabase } from "@/integrations/supabase/client";
import {
  fridgeCandidateSchema,
  fridgeInventoryItemSchema,
  normalizeIngredientName,
  type FridgeCandidate,
  type FridgeConsumptionAdjustment,
  type FridgeInventoryItem,
} from "@/models/fridgeInventory";
import type { AppLanguage } from "@/models/language";

function rowToItem(row: Record<string, unknown>): FridgeInventoryItem {
  return fridgeInventoryItemSchema.parse({
    id: row.id,
    userId: row.user_id,
    name: row.name,
    normalizedName: row.normalized_name,
    quantity: Number(row.quantity),
    unit: row.unit,
    source: row.source,
    confidence: row.confidence === null ? null : Number(row.confidence),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

async function sessionToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Inicia sesión para usar tu nevera.");
  return token;
}

export const fridgeInventoryService = {
  async list(uid: string): Promise<FridgeInventoryItem[]> {
    const { data, error } = await supabase
      .from("fridge_inventory_items")
      .select("*")
      .eq("user_id", uid)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => rowToItem(row as Record<string, unknown>));
  },

  async saveCandidates(uid: string, candidates: FridgeCandidate[], source: "manual" | "camera"): Promise<void> {
    const rows = candidates.map((candidate) => {
      const clean = fridgeCandidateSchema.parse(candidate);
      return {
        user_id: uid,
        name: clean.name,
        normalized_name: normalizeIngredientName(clean.name),
        quantity: clean.quantity,
        unit: clean.unit,
        source,
        confidence: clean.confidence,
        updated_at: new Date().toISOString(),
      };
    });
    if (rows.length === 0) return;
    const { error } = await supabase
      .from("fridge_inventory_items")
      .upsert(rows, { onConflict: "user_id,normalized_name,unit" });
    if (error) throw error;
  },

  async update(uid: string, itemId: string, patch: Pick<FridgeCandidate, "name" | "quantity" | "unit">): Promise<void> {
    const clean = fridgeCandidateSchema.parse({ ...patch, confidence: null });
    const { error } = await supabase
      .from("fridge_inventory_items")
      .update({
        name: clean.name,
        normalized_name: normalizeIngredientName(clean.name),
        quantity: clean.quantity,
        unit: clean.unit,
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId)
      .eq("user_id", uid);
    if (error) throw error;
  },

  async remove(uid: string, itemId: string): Promise<void> {
    const { error } = await supabase
      .from("fridge_inventory_items")
      .delete()
      .eq("id", itemId)
      .eq("user_id", uid);
    if (error) throw error;
  },

  async analyzePhoto(imageDataUrl: string, language: AppLanguage): Promise<{ items: FridgeCandidate[]; warnings: string[] }> {
    const token = await sessionToken();
    const response = await fetch("/api/analyze-fridge", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ imageDataUrl, language }),
    });
    const data = await response.json().catch(() => null) as {
      items?: unknown[];
      warnings?: unknown[];
      error?: { message?: string } | string;
    } | null;
    if (!response.ok) {
      const message = typeof data?.error === "string" ? data.error : data?.error?.message;
      throw new Error(message || "No se pudo analizar la foto de la nevera.");
    }
    return {
      items: (data?.items ?? []).map((item) => fridgeCandidateSchema.parse(item)),
      warnings: (data?.warnings ?? []).filter((item): item is string => typeof item === "string"),
    };
  },

  async consume(
    consumptionKey: string,
    recipeTitle: string,
    adjustments: FridgeConsumptionAdjustment[],
  ): Promise<boolean> {
    if (adjustments.length === 0) return false;
    const { data, error } = await supabase.rpc("consume_fridge_inventory", {
      _consumption_key: consumptionKey,
      _recipe_title: recipeTitle,
      _adjustments: adjustments.map((item) => ({
        itemId: item.itemId,
        quantity: item.quantity,
        ingredientName: item.ingredientName,
      })),
    });
    if (error) throw error;
    return data === true;
  },
};
