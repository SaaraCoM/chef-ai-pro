import { z } from "zod";
import { normalizeKitchenToolName } from "./kitchenToolNormalizer";

function cleanText(value: unknown, maxLength = 160): string {
  if (typeof value !== "string") return "";
  return Array.from(value.normalize("NFKC"))
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function cleanArray(value: unknown, maxItems: number, maxLength = 80): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const clean = normalizeKitchenToolName(cleanText(item, maxLength));
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

export const recipeRequestSchema = z.object({
  mainIngredient: z.preprocess((value) => cleanText(value, 140), z.string()).default(""),
  desiredDish: z.preprocess((value) => cleanText(value, 160), z.string()).default(""),
  servings: z.number().int().min(1).max(20).default(2),
  availableTools: z.preprocess((value) => cleanArray(value, 20), z.array(z.string())).default([]),
  unavailableTools: z.preprocess((value) => cleanArray(value, 20), z.array(z.string())).default([]),
  avoidedTools: z.preprocess((value) => cleanArray(value, 20), z.array(z.string())).default([]),
  dietaryRestrictions: z.preprocess((value) => cleanArray(value, 20), z.array(z.string())).default([]),
  availableIngredients: z.preprocess((value) => cleanArray(value, 80), z.array(z.string())).default([]),
  mode: z.enum(["classic", "fridge"]).default("classic"),
});

export type RecipeRequest = z.infer<typeof recipeRequestSchema>;
