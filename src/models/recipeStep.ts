import { z } from "zod";

export const recipeStepSchema = z.object({
  text: z.string().min(1),
  timeMinutes: z.number().nonnegative().default(0),
  visualCue: z.string().default(""),
  timerSeconds: z.number().nonnegative().default(0),
});

export type RecipeStep = z.infer<typeof recipeStepSchema>;