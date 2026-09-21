 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";


 

















function isoMonday(date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

export const mealPlanService = {
  weekStart: (date = new Date()) => isoMonday(date),

  async getWeek(uid, weekStart) {
    const { data, error } = await supabase
      .from("meal_plans")
      .select("data")
      .eq("user_id", uid)
      .eq("week_start", weekStart)
      .maybeSingle();
    if (error) throw error;
    return _nullishCoalesce(((_optionalChain([data, 'optionalAccess', _ => _.data]) ) ), () => ( { days: {} }));
  },

  async upsertWeek(uid, weekStart, plan) {
    const { error } = await supabase
      .from("meal_plans")
      .upsert(
        { user_id: uid, week_start: weekStart, data: plan  },
        { onConflict: "user_id,week_start" }
      );
    if (error) throw error;
  },
};