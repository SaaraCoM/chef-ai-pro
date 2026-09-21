 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";







function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export const usageService = {
  async getToday(uid) {
    const date = todayISO();
    const { data, error } = await supabase
      .from("usage_limits")
      .select("recipes_generated_today, fridge_feature_used, date")
      .eq("user_id", uid)
      .eq("date", date)
      .maybeSingle();
    if (error) throw error;
    return {
      recipesGeneratedToday: _nullishCoalesce(_optionalChain([data, 'optionalAccess', _ => _.recipes_generated_today]), () => ( 0)),
      fridgeFeatureUsed: _nullishCoalesce(_optionalChain([data, 'optionalAccess', _2 => _2.fridge_feature_used]), () => ( false)),
      date,
    };
  },

  // Note: incrementRecipes and markFridgeUsed used to live here, but quota
  // writes are now enforced server-side (generate-recipe edge function) using
  // the service role. RLS no longer allows authenticated users to write
  // usage_limits directly.

  async hasEverUsedFridge(uid) {
    const { data, error } = await supabase
      .from("usage_limits")
      .select("id")
      .eq("user_id", uid)
      .eq("fridge_feature_used", true)
      .limit(1);
    if (error) throw error;
    return (_nullishCoalesce(_optionalChain([data, 'optionalAccess', _3 => _3.length]), () => ( 0))) > 0;
  },

  async countSavedRecipes(uid) {
    const { count, error } = await supabase
      .from("recipes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", uid);
    if (error) throw error;
    return _nullishCoalesce(count, () => ( 0));
  },
};