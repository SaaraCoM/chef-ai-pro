import { z } from "zod";

export const recipeRequestSchema = z.object({
  mainIngredient: z.string().default(""),
  desiredDish: z.string().default(""),
  servings: z.number().int().min(1).max(20).default(2),
  availableTools: z.array(z.string()).default([]),
  dietaryRestrictions: z.array(z.string()).default([]),
  availableIngredients: z.array(z.string()).default([]),
  mode: z.enum(["classic", "fridge"]).default("classic"),
});

export type RecipeRequest = z.infer<typeof recipeRequestSchema>;