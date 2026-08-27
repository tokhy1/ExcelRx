import { z } from "zod";

export const SeoMetadataSchema = z.object({
  entityType: z.string().min(1).max(50),
  entityId: z.string().uuid(),
  title: z.string().max(255).nullable().optional(),
  description: z.string().nullable().optional(),
  canonicalUrl: z.string().max(2048).nullable().optional(),
  ogImageUrl: z.string().max(2048).nullable().optional(),
});

export const BlogPostStatusSchema = z.enum(["draft", "published", "archived"]);
export type BlogPostStatus = z.infer<typeof BlogPostStatusSchema>;

export const BlogPostSchema = z.object({
  title: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  content: z.any().nullable().optional(),
  excerpt: z.string().nullable().optional(),
  authorId: z.string().uuid().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  status: BlogPostStatusSchema.default("draft"),
  readingTimeMinutes: z.number().int().min(0).nullable().optional(),
  metadata: z.string().nullable().optional(),
});

export const BlogCategorySchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
});

export const BlogTagSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100),
});

export type SeoMetadataDto = z.infer<typeof SeoMetadataSchema>;
export type BlogPostDto = z.infer<typeof BlogPostSchema>;
export type BlogCategoryDto = z.infer<typeof BlogCategorySchema>;
export type BlogTagDto = z.infer<typeof BlogTagSchema>;
