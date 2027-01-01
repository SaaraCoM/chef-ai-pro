import { z } from "zod";
import { ingredientSchema } from "./ingredient";
import { kitchenToolSchema } from "./kitchenTool";
import { recipeStepSchema } from "./recipeStep";

export const recipeSummarySchema = z.object({
  whatItIs: z.string().default(""),
  difficulty: z.string().default("Fácil"),
  estimatedTimeMinutes: z.number().nonnegative().default(0),
});

export const recipeKeyPointsSchema = z.object({
  criticalTechniques: z.array(z.string()).default([]),
  commonMistakes: z.array(z.string()).default([]),
  howToKnowItIsDone: z.array(z.string()).default([]),
});

export const recipeSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  summary: recipeSummarySchema,
  assumptions: z.array(z.string()).default([]),
  kcal: z.number().nonnegative().default(0),
  servings: z.number().int().positive().default(2),
  baseServings: z.number().int().positive().optional(),
  ingredients: z.array(ingredientSchema).default([]),
  tools: z.array(kitchenToolSchema).default([]),
  steps: z.array(recipeStepSchema).default([]),
  keyPoints: recipeKeyPointsSchema,
  variations: z.array(z.string()).default([]),
  imageUrl: z.string().optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]).optional(),
  source: z.enum(["generated", "batch_cooking", "imported", "manual"]).optional(),
  sourceUrl: z.string().optional(),
  importedAt: z.string().optional(),
  batchId: z.string().optional(),
  isFavorite: z.boolean().optional(),
  createdAt: z.number().optional(),
  updatedAt: z.number().optional(),
});

export type RecipeSummary = z.infer<typeof recipeSummarySchema>;
export type RecipeKeyPoints = z.infer<typeof recipeKeyPointsSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
