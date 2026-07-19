import type { BatchCookingPlan } from "./batchCooking";

function normalize(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function consolidateBatchShoppingList(plan: BatchCookingPlan): BatchCookingPlan {
  const byKey = new Map<string, BatchCookingPlan["shoppingList"][number]>();
  for (const item of plan.shoppingList) {
    const key = `${normalize(item.name)}|${normalize(item.unit)}`;
    const current = byKey.get(key);
    if (!current) {
      byKey.set(key, { ...item, alternatives: [...new Set(item.alternatives)] });
      continue;
    }
    current.quantity += item.quantity;
    current.estimated = current.estimated || item.estimated;
    current.alternatives = [...new Set([...current.alternatives, ...item.alternatives])].slice(0, 5);
  }
  return { ...plan, shoppingList: [...byKey.values()] };
}

