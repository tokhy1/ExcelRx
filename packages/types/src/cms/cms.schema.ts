import { z } from "zod";

export const CmsPageStatusSchema = z.enum(["draft", "published", "archived"]);
export type CmsPageStatus = z.infer<typeof CmsPageStatusSchema>;

export const CmsPageSchema = z.object({
  title: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  content: z.any().nullable().optional(),
  status: CmsPageStatusSchema.default("draft"),
});

export const CmsBlockSchema = z.object({
  pageId: z.string().uuid(),
  type: z.string().min(1).max(100),
  data: z.any().nullable().optional(),
  orderIndex: z.number().int().min(0).default(0),
});

export const CmsMenuSchema = z.object({
  identifier: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
});

export const CmsMenuItemSchema = z.object({
  menuId: z.string().uuid(),
  label: z.string().min(1).max(255),
  url: z.string().min(1).max(2048),
  parentId: z.string().uuid().nullable().optional(),
  orderIndex: z.number().int().min(0).default(0),
});

export const CmsMediaSchema = z.object({
  filename: z.string().min(1).max(255),
  url: z.string().min(1).max(2048),
  mimeType: z.string().max(100).nullable().optional(),
  sizeBytes: z.number().int().min(0).nullable().optional(),
  altText: z.string().max(255).nullable().optional(),
});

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

export type CmsPageDto = z.infer<typeof CmsPageSchema>;
export type CmsBlockDto = z.infer<typeof CmsBlockSchema>;
export type CmsMenuDto = z.infer<typeof CmsMenuSchema>;
export type CmsMenuItemDto = z.infer<typeof CmsMenuItemSchema>;
export type CmsMediaDto = z.infer<typeof CmsMediaSchema>;
export type SeoMetadataDto = z.infer<typeof SeoMetadataSchema>;
export type BlogPostDto = z.infer<typeof BlogPostSchema>;
export type BlogCategoryDto = z.infer<typeof BlogCategorySchema>;
export type BlogTagDto = z.infer<typeof BlogTagSchema>;
