import { z } from "zod";

export const instagramImportStatusSchema = z.enum([
  "ready",
  "partial",
  "manual_review_required",
  "failed",
]);

export const recipeImportMetadataSchema = z.object({
  source: z.literal("instagram_reel"),
  originalUrl: z.string().url(),
  canonicalUrl: z.string().url(),
  externalId: z.string().min(1).max(120),
  author: z.string().max(160).default(""),
  authorUrl: z.string().url().optional(),
  provider: z.string().min(1).max(80),
  status: instagramImportStatusSchema,
  inferredFields: z.array(z.string().max(80)).max(40).default([]),
  incompleteFields: z.array(z.string().max(80)).max(40).default([]),
  errors: z.array(z.string().max(300)).max(20).default([]),
  importedAt: z.string().datetime(),
});

export type RecipeImportMetadata = z.infer<typeof recipeImportMetadataSchema>;
