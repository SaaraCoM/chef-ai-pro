import type { z } from "zod";
import { recipeRequestSchema } from "@/models/recipeRequest";

/** Classic generator form: keeps all fields optional-friendly; main ingredient is OPTIONAL. */
export const recipeGeneratorSchema = recipeRequestSchema;

export type RecipeGeneratorForm = z.input<typeof recipeGeneratorSchema>;
export type RecipeGeneratorParsed = z.output<typeof recipeGeneratorSchema>;