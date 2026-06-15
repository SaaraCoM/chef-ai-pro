import { z } from "zod";

export const recipeStepSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const step = value as Record<string, unknown>;
  const instruction = typeof step.instruction === "string" && step.instruction.trim()
    ? step.instruction
    : typeof step.text === "string" && step.text.trim()
      ? step.text
      : "";
  return {
    ...step,
    instruction,
    text: typeof step.text === "string" && step.text.trim() ? step.text : instruction || "Continua con la preparacion.",
  };
}, z.object({
  title: z.string().default(""),
  instruction: z.string().default(""),
  text: z.string().min(1),
  timeMinutes: z.number().nonnegative().default(0),
  visualCue: z.string().default(""),
  timerSeconds: z.number().nonnegative().default(0),
  stepIngredients: z.array(z.string()).default([]),
  beginnerTip: z.string().default(""),
  commonMistake: z.string().default(""),
  visualReference: z.string().default(""),
  imageUrl: z.string().optional(),
}));

export type RecipeStep = z.infer<typeof recipeStepSchema>;
