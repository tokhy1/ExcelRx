import { z } from "zod";

const SlugSchema = z
  .string()
  .min(1, "Slug is required")
  .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens");

const NonEmptyUpdateSchema = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  schema.partial().refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

const StatusSchema = z.enum(["draft", "active", "archived"]);
const PublishedStatusSchema = z.enum(["draft", "published"]);
const QuestionTypeSchema = z.enum(["single_choice", "multiple_choice", "text", "boolean", "number_range"]);
const JsonObjectSchema = z.record(z.string(), z.unknown());
const NullableUuidSchema = z.string().uuid().nullable();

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
  slug: SlugSchema,
  description: z.string().optional(),
  isPrescriptionOnly: z.boolean().default(false),
  categoryId: z.string().uuid().optional(),
  status: StatusSchema.default("draft"),
  metadata: z.union([JsonObjectSchema, z.string()]).optional(),
});

export type CreateProductDto = z.infer<typeof CreateProductSchema>;

export const UpdateProductSchema = NonEmptyUpdateSchema(
  CreateProductSchema.extend({
    categoryId: NullableUuidSchema.optional(),
  }).omit({ isPrescriptionOnly: true }).extend({
    isPrescriptionOnly: z.boolean().optional(),
  }),
);

export type UpdateProductDto = z.infer<typeof UpdateProductSchema>;

export const CreateVariantSchema = z.object({
  sku: z.string().min(1, "SKU is required"),
  strength: z.string().optional(),
  packSize: z.string().optional(),
  price: z.number().positive("Price must be greater than zero"),
  status: z.enum(["active", "inactive", "archived"]).default("active"),
});

export type CreateVariantDto = z.infer<typeof CreateVariantSchema>;

export const UpdateVariantSchema = NonEmptyUpdateSchema(CreateVariantSchema);

export type UpdateVariantDto = z.infer<typeof UpdateVariantSchema>;

export const CreateCategorySchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: SlugSchema,
  parentId: z.string().uuid().optional(),
  orderIndex: z.number().int().nonnegative().optional(),
});

export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = NonEmptyUpdateSchema(
  CreateCategorySchema.extend({
    parentId: NullableUuidSchema.optional(),
  }),
);

export type UpdateCategoryDto = z.infer<typeof UpdateCategorySchema>;

export const CreateTreatmentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: SlugSchema,
  description: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  status: StatusSchema.default("active"),
  metadata: z.union([JsonObjectSchema, z.string()]).optional(),
  productIds: z.array(z.string().uuid()).optional(),
  questionnaireId: z.string().uuid().optional().nullable(),
});

export type CreateTreatmentDto = z.infer<typeof CreateTreatmentSchema>;

export const UpdateTreatmentSchema = NonEmptyUpdateSchema(
  CreateTreatmentSchema.extend({
    categoryId: NullableUuidSchema.optional(),
  }),
);

export type UpdateTreatmentDto = z.infer<typeof UpdateTreatmentSchema>;

export const CreateQuestionnaireSchema = z.object({
  treatmentId: z.string().uuid("Invalid treatment ID"),
  title: z.string().min(1, "Title is required"),
  isActive: z.boolean().optional(),
});

export type CreateQuestionnaireDto = z.infer<typeof CreateQuestionnaireSchema>;

export const UpdateQuestionnaireSchema = NonEmptyUpdateSchema(
  z.object({
    title: z.string().min(1, "Title is required"),
    isActive: z.boolean(),
  }),
);

export type UpdateQuestionnaireDto = z.infer<typeof UpdateQuestionnaireSchema>;

export const CreateQuestionSchema = z.object({
  questionText: z.string().min(1, "Question text is required"),
  type: QuestionTypeSchema.default("single_choice"),
  options: z.array(z.unknown()).optional(),
  isRequired: z.boolean().default(true),
  orderIndex: z.number().int().nonnegative().optional(),
  flagRules: z.preprocess(
    (val) => {
      if (val == null) return null;
      if (
        !Array.isArray(val) &&
        typeof val === "object" &&
        ("reject" in val || "refer" in val || "accept" in val)
      ) {
        const out: Array<{ operator: string; value: unknown; action: string }> = [];
        const collect = (values: unknown, action: string) => {
          if (Array.isArray(values)) {
            for (const v of values) out.push({ operator: "in", value: v, action });
          }
        };
        collect((val as Record<string, unknown>).reject, "reject");
        collect((val as Record<string, unknown>).refer, "refer");
        collect((val as Record<string, unknown>).accept, "flag");
        return out;
      }
      return val;
    },
    z
      .array(
        z.object({
          operator: z.enum(["equals", "not_equals", "in", "gt", "lt", "gte", "lte"]),
          value: z.any(),
          action: z.enum(["reject", "refer", "flag"]),
          message: z.string().optional(),
        }),
      )
      .optional()
      .nullable(),
  ),
});

export type CreateQuestionDto = z.infer<typeof CreateQuestionSchema>;

export const UpdateQuestionSchema = NonEmptyUpdateSchema(CreateQuestionSchema);

export type UpdateQuestionDto = z.infer<typeof UpdateQuestionSchema>;

export const CreateBlockSchema = z.object({
  type: z.string().min(1, "Block type is required"),
  data: JsonObjectSchema,
  orderIndex: z.number().int().nonnegative().optional(),
});

export type CreateBlockDto = z.infer<typeof CreateBlockSchema>;

export const UpdateBlockSchema = NonEmptyUpdateSchema(CreateBlockSchema);

export type UpdateBlockDto = z.infer<typeof UpdateBlockSchema>;

export const CreateBlogPostSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: SlugSchema,
  excerpt: z.string().optional(),
  content: z.union([
    z.object({ format: z.literal("markdown"), body: z.string() }),
    z.object({ format: z.literal("html"), html: z.string() }),
    JsonObjectSchema,
  ]),
  categoryId: z.string().uuid().optional(),
  status: PublishedStatusSchema.default("draft"),
  readingTimeMinutes: z.number().int().positive().optional(),
});

export type CreateBlogPostDto = z.infer<typeof CreateBlogPostSchema>;

export const UpdateBlogPostSchema = NonEmptyUpdateSchema(
  CreateBlogPostSchema.extend({
    categoryId: NullableUuidSchema.optional(),
    tags: z.array(z.string().min(1)).optional(),
  }),
);

export type UpdateBlogPostDto = z.infer<typeof UpdateBlogPostSchema>;

export const CreateBlogCategorySchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: SlugSchema,
});

export type CreateBlogCategoryDto = z.infer<typeof CreateBlogCategorySchema>;

export const CreateCmsPageSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: SlugSchema,
  content: JsonObjectSchema.optional(),
  status: PublishedStatusSchema.default("draft"),
});

export type CreateCmsPageDto = z.infer<typeof CreateCmsPageSchema>;

export const UpdateCmsPageSchema = NonEmptyUpdateSchema(CreateCmsPageSchema);

export type UpdateCmsPageDto = z.infer<typeof UpdateCmsPageSchema>;

export const CreateFeatureFlagSchema = z.object({
  key: z.string().min(1).max(100),
  enabled: z.boolean().default(false),
  description: z.string().nullable().optional(),
});

export type CreateFeatureFlagDto = z.infer<typeof CreateFeatureFlagSchema>;

export const UpdateFeatureFlagSchema = NonEmptyUpdateSchema(
  z.object({
    enabled: z.boolean(),
    description: z.string().nullable(),
  }),
);

export type UpdateFeatureFlagDto = z.infer<typeof UpdateFeatureFlagSchema>;

export const UpdateSupportTicketSchema = NonEmptyUpdateSchema(
  z.object({
    status: z.enum(["open", "in_progress", "resolved", "closed"]),
    priority: z.enum(["low", "medium", "high", "urgent"]),
  }),
);

export type UpdateSupportTicketDto = z.infer<typeof UpdateSupportTicketSchema>;

export const UpdateSettingSchema = z.object({
  value: z.unknown(),
});

export type UpdateSettingDto = z.infer<typeof UpdateSettingSchema>;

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
