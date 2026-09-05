import { z } from "zod";

export const CategorySchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  parentId: z.string().uuid().nullable().optional(),
  orderIndex: z.number().int().min(0).default(0),
});

export const ProductStatusSchema = z.enum(["active", "draft", "archived"]);
export type ProductStatus = z.infer<typeof ProductStatusSchema>;

export const ProductSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  classification: z.string().min(1).max(100).default("POM"),
  isPrescriptionOnly: z.boolean().default(false),
  categoryId: z.string().uuid().nullable().optional(),
  status: ProductStatusSchema.default("draft"),
  metadata: z.string().nullable().optional(),
});

export const ProductVariantSchema = z.object({
  productId: z.string().uuid(),
  sku: z.string().min(1).max(100),
  strength: z.string().max(100).nullable().optional(),
  packSize: z.string().max(100).nullable().optional(),
  price: z.number().min(0),
  compareAtPrice: z.number().min(0).nullable().optional(),
  status: z.enum(["active", "inactive", "discontinued"]).default("active"),
});

export const ProductImageSchema = z.object({
  productId: z.string().uuid(),
  url: z.string().min(1).max(2048),
  altText: z.string().max(255).nullable().optional(),
  orderIndex: z.number().int().min(0).default(0),
});

export const TreatmentSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  status: ProductStatusSchema.default("draft"),
  metadata: z.string().nullable().optional(),
});

export const InventorySchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(10),
});

export const CatalogSearchSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  classification: z.string().optional(),
  status: ProductStatusSchema.optional(),
  prescriptionOnly: z.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["name_asc", "name_desc", "price_asc", "price_desc", "newest"]).default("newest"),
});

export type CategoryDto = z.infer<typeof CategorySchema>;
export type ProductDto = z.infer<typeof ProductSchema>;
export type ProductVariantDto = z.infer<typeof ProductVariantSchema>;
export type ProductImageDto = z.infer<typeof ProductImageSchema>;
export type TreatmentDto = z.infer<typeof TreatmentSchema>;
export type InventoryDto = z.infer<typeof InventorySchema>;
export type CatalogSearchDto = z.infer<typeof CatalogSearchSchema>;
