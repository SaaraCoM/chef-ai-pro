import { z } from "zod";
import { recipeSchema } from "./recipe";
import { recipeImportMetadataSchema } from "./recipeImportMetadata";

export const instagramImportPreviewSchema = z.object({
  recipe: recipeSchema,
  importMetadata: recipeImportMetadataSchema,
});

export type InstagramImportPreview = z.infer<typeof instagramImportPreviewSchema>;
