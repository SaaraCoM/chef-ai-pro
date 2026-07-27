export type ConsolidatedApiOperation = "analyze-fridge" | "instagram-reel" | "import-recipe";

export function resolveConsolidatedApiOperation(value: unknown): ConsolidatedApiOperation {
  const operation = Array.isArray(value) ? value[0] : value;
  if (operation === "analyze-fridge" || operation === "instagram-reel") return operation;
  return "import-recipe";
}
