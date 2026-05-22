import { z } from "zod";

export const recipeRequestSchema = z.object({
  mainIngredient: z.string().min(1, "Indica un ingrediente principal"),
  desiredDish: z.string().default(""),
  servings: z.number().int().min(1).max(20).default(2),
  availableTools: z.array(z.string()).default([]),
  dietaryRestrictions: z.array(z.string()).default([]),
});

export type RecipeRequest = z.infer<typeof recipeRequestSchema>;