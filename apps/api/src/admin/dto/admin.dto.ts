import { z } from "zod";

export const CreateUserSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  roles: z.array(z.enum(["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"])).default(["User"]),
});

export type CreateUserDto = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z.object({
  status: z.enum(["active", "suspended", "locked"]).optional(),
  roles: z.array(z.enum(["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"])).optional(),
});

export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;

export const CreateProductSchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: z.string().min(1, "Slug is required").regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  description: z.string().optional(),
  isPrescriptionOnly: z.boolean().default(false),
  categoryId: z.string().uuid().optional(),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
});

export type CreateProductDto = z.infer<typeof CreateProductSchema>;

export const CreateQuestionnaireSchema = z.object({
  treatmentId: z.string().uuid("Invalid treatment ID"),
  title: z.string().min(1, "Title is required"),
  isActive: z.boolean().optional(),
});

export type CreateQuestionnaireDto = z.infer<typeof CreateQuestionnaireSchema>;

export const CreateQuestionSchema = z.object({
  questionText: z.string().min(1, "Question text is required"),
  type: z.enum(["single_choice", "multiple_choice", "text", "boolean", "number_range"]).default("single_choice"),
  options: z.array(z.any()).optional(),
  isRequired: z.boolean().default(true),
  orderIndex: z.number().int().positive().optional(),
  flagRules: z.record(z.any()).optional(),
});

export type CreateQuestionDto = z.infer<typeof CreateQuestionSchema>;

export const CreateBlockSchema = z.object({
  type: z.enum(["hero", "features", "faq"]),
  data: z.record(z.any()),
  orderIndex: z.number().int().positive().optional(),
});

export type CreateBlockDto = z.infer<typeof CreateBlockSchema>;

export const CreateBlogPostSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: z.string().min(1, "Slug is required").regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  excerpt: z.string().optional(),
  content: z.union([
    z.object({ format: z.literal("markdown"), body: z.string() }),
    z.object({ format: z.literal("html"), html: z.string() }),
  ]),
  categoryId: z.string().uuid().optional(),
  status: z.enum(["draft", "published"]).default("draft"),
});

export type CreateBlogPostDto = z.infer<typeof CreateBlogPostSchema>;

export const CreateCouponSchema = z.object({
  code: z.string().min(1, "Code is required"),
  type: z.enum(["percentage", "fixed_amount"]),
  value: z.number().positive(),
  minOrder: z.number().nonnegative().default(0),
  maxUses: z.number().int().positive().optional(),
  expiresAt: z.string().datetime().optional(),
});

export type CreateCouponDto = z.infer<typeof CreateCouponSchema>;

export const CreateCmsPageSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: z.string().min(1, "Slug is required").regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  status: z.enum(["draft", "published"]).default("draft"),
});

export type CreateCmsPageDto = z.infer<typeof CreateCmsPageSchema>;

export const UpdateInventorySchema = z
  .object({
    quantity: z.number().int("Quantity must be an integer").min(0, "Quantity cannot be negative").optional(),
    lowStockThreshold: z
      .number()
      .int("Threshold must be an integer")
      .min(0, "Threshold cannot be negative")
      .optional(),
  })
  .refine((d) => d.quantity !== undefined || d.lowStockThreshold !== undefined, {
    message: "At least one field (quantity or lowStockThreshold) is required",
  });

export type UpdateInventoryDto = z.infer<typeof UpdateInventorySchema>;
