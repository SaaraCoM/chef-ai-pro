 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";
import {
  fridgeCandidateSchema,
  fridgeInventoryItemSchema,
  normalizeIngredientName,



} from "@/models/fridgeInventory";


function rowToItem(row) {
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

async function sessionToken() {
  const { data } = await supabase.auth.getSession();
  const token = _optionalChain([data, 'access', _ => _.session, 'optionalAccess', _2 => _2.access_token]);
  if (!token) throw new Error("Inicia sesión para usar tu nevera.");
  return token;
}

export const fridgeInventoryService = {
  async list(uid) {
    const { data, error } = await supabase
      .from("fridge_inventory_items")
      .select("*")
      .eq("user_id", uid)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (_nullishCoalesce(data, () => ( []))).map((row) => rowToItem(row ));
  },

  async saveCandidates(uid, candidates, source) {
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

  async update(uid, itemId, patch) {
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

  async remove(uid, itemId) {
    const { error } = await supabase
      .from("fridge_inventory_items")
      .delete()
      .eq("id", itemId)
      .eq("user_id", uid);
    if (error) throw error;
  },

  async analyzePhoto(imageDataUrl, language) {
    const token = await sessionToken();
    const response = await fetch("/api/analyze-fridge", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ imageDataUrl, language }),
    });
    const data = await response.json().catch(() => null) 



;
    if (!response.ok) {
      const message = typeof _optionalChain([data, 'optionalAccess', _3 => _3.error]) === "string" ? data.error : _optionalChain([data, 'optionalAccess', _4 => _4.error, 'optionalAccess', _5 => _5.message]);
      throw new Error(message || "No se pudo analizar la foto de la nevera.");
    }
    return {
      items: (_nullishCoalesce(_optionalChain([data, 'optionalAccess', _6 => _6.items]), () => ( []))).map((item) => fridgeCandidateSchema.parse(item)),
      warnings: (_nullishCoalesce(_optionalChain([data, 'optionalAccess', _7 => _7.warnings]), () => ( []))).filter((item) => typeof item === "string"),
    };
  },

  async consume(
    consumptionKey,
    recipeTitle,
    adjustments,
  ) {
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
