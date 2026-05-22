import { z } from "zod";
import { recipeRequestSchema } from "@/models/recipeRequest";

export const recipeGeneratorSchema = recipeRequestSchema.extend({
  mainIngredient: z.string().min(2, "Indica un ingrediente principal"),
});

export type RecipeGeneratorForm = z.input<typeof recipeGeneratorSchema>;
export type RecipeGeneratorParsed = z.output<typeof recipeGeneratorSchema>;