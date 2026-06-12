import { z } from "zod";

export const recipeStepSchema = z.object({
  title: z.string().default(""),
  instruction: z.string().default(""),
  text: z.string().min(1),
  timeMinutes: z.number().nonnegative().default(0),
  visualCue: z.string().default(""),
  timerSeconds: z.number().nonnegative().default(0),
  stepIngredients: z.array(z.string()).default([]),
  imageUrl: z.string().optional(),
});

export type RecipeStep = z.infer<typeof recipeStepSchema>;
