import { z } from "zod";
import { ingredientSchema } from "./ingredient.js";
import { kitchenToolSchema } from "./kitchenTool.js";
import { machineInstructionsSchema } from "./machineInstruction.js";
import { recipeStepSchema } from "./recipeStep.js";
import { recipeImportMetadataSchema } from "./recipeImportMetadata.js";
import { measurementUnitSchema } from "./measurementUnit.js";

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

export const nutritionValuesSchema = z.object({
  kcal: z.number().nonnegative().default(0),
  proteinGrams: z.number().nonnegative().default(0),
  carbsGrams: z.number().nonnegative().default(0),
  fatGrams: z.number().nonnegative().default(0),
  fiberGrams: z.number().nonnegative().default(0),
  sugarGrams: z.number().nonnegative().default(0),
  sodiumMilligrams: z.number().nonnegative().default(0),
});

export const nutritionStepInsightSchema = z.object({
  title: z.string().default(""),
  instruction: z.string().default(""),
});

export const nutritionAnalysisSchema = z.object({
  perServing: nutritionValuesSchema.default({ kcal: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, fiberGrams: 0, sugarGrams: 0, sodiumMilligrams: 0 }),
  total: nutritionValuesSchema.default({ kcal: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, fiberGrams: 0, sugarGrams: 0, sodiumMilligrams: 0 }),
  healthScore: z.number().min(0).max(100).default(0),
  macroBalance: z.string().default(""),
  highlights: z.array(z.string()).default([]),
  cautions: z.array(z.string()).default([]),
  stepInsights: z.array(nutritionStepInsightSchema).default([]),
  disclaimer: z.string().default("Valores estimados por IA; pueden variar según marcas, cantidades exactas y métodos de cocción."),
});

export const recipeBudgetSchema = z.object({
  estimatedTotalEuros: z.number().nonnegative().default(0),
  estimatedPerServingEuros: z.number().nonnegative().default(0),
  confidence: z.string().default("Estimación"),
  savingTips: z.array(z.string()).default([]),
});

export const studentShoppingSchema = z.object({
  buyOnlyIfMissing: z.array(z.string()).default([]),
  pantryBasics: z.array(z.string()).default([]),
  cheapSwaps: z.array(z.string()).default([]),
});

export const beginnerGuideSchema = z.object({
  level: z.string().default("Nivel cero"),
  techniques: z.array(z.string()).default([]),
  safetyWarnings: z.array(z.string()).default([]),
  weeklyCheapMenuIdeas: z.array(z.string()).default([]),
});

export const fridgeGenerationContextSchema = z.object({
  prioritized: z.boolean().default(false),
  availableIngredients: z.array(z.string()).default([]),
});

export const recipeSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  summary: recipeSummarySchema,
  assumptions: z.array(z.string()).default([]),
  kcal: z.number().nonnegative().default(0),
  servings: z.number().int().positive().default(2),
  baseServings: z.number().int().positive().optional(),
  displayMeasurementUnit: measurementUnitSchema.optional(),
  ingredients: z.array(ingredientSchema).default([]),
  tools: z.array(kitchenToolSchema).default([]),
  steps: z.array(recipeStepSchema).default([]),
  machineInstructions: machineInstructionsSchema.default([]),
  keyPoints: recipeKeyPointsSchema,
  nutritionAnalysis: nutritionAnalysisSchema.optional(),
  budget: recipeBudgetSchema.optional(),
  studentShopping: studentShoppingSchema.optional(),
  beginnerGuide: beginnerGuideSchema.optional(),
  fridgeContext: fridgeGenerationContextSchema.optional(),
  variations: z.array(z.string()).default([]),
  notes: z.string().max(2_000).optional(),
  imageUrl: z.string().optional(),
  coverImageUrl: z.string().optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]).optional(),
  source: z.enum(["generated", "batch_cooking", "imported", "manual"]).optional(),
  sourceUrl: z.string().optional(),
  importedAt: z.string().optional(),
  importMetadata: recipeImportMetadataSchema.optional(),
  batchId: z.string().optional(),
  createdAt: z.number().optional(),
  updatedAt: z.number().optional(),
});

export type RecipeSummary = z.infer<typeof recipeSummarySchema>;
export type RecipeKeyPoints = z.infer<typeof recipeKeyPointsSchema>;
export type NutritionValues = z.infer<typeof nutritionValuesSchema>;
export type NutritionAnalysis = z.infer<typeof nutritionAnalysisSchema>;
export type RecipeBudget = z.infer<typeof recipeBudgetSchema>;
export type StudentShopping = z.infer<typeof studentShoppingSchema>;
export type BeginnerGuide = z.infer<typeof beginnerGuideSchema>;
export type FridgeGenerationContext = z.infer<typeof fridgeGenerationContextSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
