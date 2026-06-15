import { z } from "zod";

export const ingredientSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().nonnegative(),
  unit: z.string().default(""),
  substitutions: z.array(z.string()).default([]),
  budgetSubstitutions: z.array(z.string()).default([]),
  baseQuantity: z.number().nonnegative().optional(),
});

export type Ingredient = z.infer<typeof ingredientSchema>;
