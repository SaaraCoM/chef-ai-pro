import { z } from "zod";

export const batchCookingConfigSchema = z.object({
  people: z.number().int().min(1).max(20).default(2),
  dietaryPreferences: z.array(z.string().max(80)).max(20).default([]),
  allergies: z.array(z.string().max(80)).max(20).default([]),
  excludedIngredients: z.array(z.string().max(80)).max(40).default([]),
  nutritionalGoal: z.string().max(160).default(""),
  supermarket: z.string().max(120).default(""),
  days: z.number().int().min(1).max(14).default(7),
  mealsPerDay: z.array(z.enum(["breakfast", "lunch", "dinner", "snack"])).min(1).max(4).default(["lunch", "dinner"]),
  selectedRecipeIds: z.array(z.string().uuid()).max(30).default([]),
});

const batchIngredientSchema = z.object({
  name: z.string().min(1).max(160),
  quantity: z.number().nonnegative().default(0),
  unit: z.string().max(40).default(""),
  category: z.string().max(80).default("Otros"),
  estimated: z.boolean().default(false),
  alternatives: z.array(z.string().max(160)).max(5).default([]),
});

const batchRecipeSchema = z.object({
  title: z.string().min(1).max(200),
  servings: z.number().int().positive().max(100),
  sourceRecipeId: z.string().uuid().optional(),
  ingredients: z.array(batchIngredientSchema).max(80).default([]),
  steps: z.array(z.string().max(600)).max(30).default([]),
  prepMinutes: z.number().nonnegative().max(1_440).default(0),
  cookMinutes: z.number().nonnegative().max(1_440).default(0),
  estimated: z.boolean().default(false),
});

const mealSchema = z.object({
  slot: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  title: z.string().min(1).max(200),
  recipeTitle: z.string().min(1).max(200),
  sourceRecipeId: z.string().uuid().optional(),
  servings: z.number().int().positive().max(100),
  estimated: z.boolean().default(false),
});

export const batchCookingPlanSchema = z.object({
  title: z.string().min(1).max(200).default("Plan de batch cooking"),
  summary: z.string().max(1_000).default(""),
  days: z.array(z.object({ day: z.number().int().min(1).max(14), label: z.string().max(80), meals: z.array(mealSchema).max(4) })).max(14).default([]),
  recipes: z.array(batchRecipeSchema).max(40).default([]),
  sessions: z.array(z.object({
    title: z.string().min(1).max(160),
    day: z.string().max(80).default(""),
    estimatedMinutes: z.number().nonnegative().max(1_440).default(0),
    steps: z.array(z.string().max(600)).max(50).default([]),
    parallelTasks: z.array(z.string().max(300)).max(20).default([]),
  })).max(10).default([]),
  storage: z.array(z.object({
    preparation: z.string().min(1).max(200),
    method: z.enum(["refrigerate", "freeze", "pantry"]),
    duration: z.string().max(120).default(""),
    instructions: z.string().max(500).default(""),
    estimated: z.boolean().default(false),
  })).max(80).default([]),
  shoppingList: z.array(batchIngredientSchema).max(300).default([]),
  assumptions: z.array(z.string().max(400)).max(40).default([]),
  supermarketNotice: z.string().max(500).default(""),
  version: z.number().int().positive().default(1),
});

export const storedBatchCookingPlanSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  title: z.string(),
  status: z.enum(["draft", "ready", "archived"]),
  version: z.number().int().positive(),
  config: batchCookingConfigSchema,
  plan: batchCookingPlanSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type BatchCookingConfig = z.infer<typeof batchCookingConfigSchema>;
export type BatchCookingPlan = z.infer<typeof batchCookingPlanSchema>;
export type StoredBatchCookingPlan = z.infer<typeof storedBatchCookingPlanSchema>;

