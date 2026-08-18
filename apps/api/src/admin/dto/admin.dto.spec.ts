import {
  CreateCategorySchema,
  CreateVariantSchema,
  UpdateBlogPostSchema,
  UpdateBlockSchema,
  UpdateCategorySchema,
  UpdateCmsPageSchema,
  UpdateCouponSchema,
  UpdateProductSchema,
  UpdateQuestionSchema,
  UpdateQuestionnaireSchema,
  UpdateTreatmentSchema,
  UpdateVariantSchema,
} from "./admin.dto";

describe("admin DTO schemas", () => {
  const uuid = "11111111-1111-4111-8111-111111111111";

  it("validates partial product updates and rejects invalid statuses", () => {
    expect(UpdateProductSchema.parse({ name: "Finasteride", status: "active" })).toEqual({
      name: "Finasteride",
      status: "active",
    });

    expect(() => UpdateProductSchema.parse({ status: "deleted" })).toThrow();
  });

  it("validates variant create and update prices as positive numbers", () => {
    expect(CreateVariantSchema.parse({ sku: "SKU-1", price: 12.5 })).toEqual({
      sku: "SKU-1",
      price: 12.5,
      status: "active",
    });

    expect(() => UpdateVariantSchema.parse({ price: 0 })).toThrow();
  });

  it("validates category and treatment references as UUIDs", () => {
    expect(CreateCategorySchema.parse({ name: "Hair Loss", slug: "hair-loss", parentId: uuid })).toMatchObject({
      name: "Hair Loss",
      slug: "hair-loss",
      parentId: uuid,
    });
    expect(UpdateTreatmentSchema.parse({ categoryId: uuid, status: "active" })).toEqual({
      categoryId: uuid,
      status: "active",
    });

    expect(() => UpdateCategorySchema.parse({ parentId: "not-a-uuid" })).toThrow();
  });

  it("validates coupon updates including activation flags", () => {
    expect(UpdateCouponSchema.parse({ code: "summer20", isActive: false })).toEqual({
      code: "summer20",
      isActive: false,
    });

    expect(() => UpdateCouponSchema.parse({ maxUses: -1 })).toThrow();
  });

  it("validates CMS and blog update payloads without accepting empty updates", () => {
    expect(UpdateCmsPageSchema.parse({ content: { sections: [] }, status: "published" })).toEqual({
      content: { sections: [] },
      status: "published",
    });
    expect(UpdateBlogPostSchema.parse({ tags: ["Hair Loss"], status: "draft" })).toEqual({
      tags: ["Hair Loss"],
      status: "draft",
    });
    expect(UpdateBlockSchema.parse({ data: { text: "Updated" } })).toEqual({ data: { text: "Updated" } });

    expect(() => UpdateCmsPageSchema.parse({})).toThrow();
  });

  it("validates questionnaire updates and question types", () => {
    expect(UpdateQuestionnaireSchema.parse({ title: "Updated", isActive: true })).toEqual({
      title: "Updated",
      isActive: true,
    });
    expect(UpdateQuestionSchema.parse({ questionText: "Are you pregnant?", type: "boolean" })).toEqual({
      questionText: "Are you pregnant?",
      type: "boolean",
    });

    expect(() => UpdateQuestionSchema.parse({ type: "file_upload" })).toThrow();
  });
});
