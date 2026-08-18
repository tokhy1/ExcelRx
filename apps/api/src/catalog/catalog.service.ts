import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { db } from "@excelrx/database";
import {
  categories,
  products,
  productVariants,
  productImages,
  treatments,
  treatmentProducts,
  inventory,
  reviews,
  users,
} from "@excelrx/database";
import { eq, and, like, ilike, sql, desc, asc, count, inArray, or } from "drizzle-orm";
import type { CatalogSearchDto } from "@excelrx/types";

@Injectable()
export class CatalogService {
  async getCategories(parentId?: string | null) {
    return db
      .select()
      .from(categories)
      .where(
        parentId === null
          ? sql`${categories.parentId} IS NULL`
          : parentId
            ? eq(categories.parentId, parentId)
            : undefined,
      )
      .orderBy(asc(categories.orderIndex), asc(categories.name));
  }

  async getCategoryBySlug(slug: string) {
    const [cat] = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, slug))
      .limit(1);
    if (!cat) throw new NotFoundException("Category not found");
    return cat;
  }

  async getTreatments(search?: string, categorySlug?: string) {
    const conditions: any[] = [eq(treatments.status, "active")];

    if (search) {
      conditions.push(
        or(
          ilike(treatments.name, `%${search}%`),
          ilike(treatments.description, `%${search}%`),
        ) as any,
      );
    }

    let treatmentQuery: any = db
      .select({
        id: treatments.id,
        name: treatments.name,
        slug: treatments.slug,
        description: treatments.description,
        categoryId: treatments.categoryId,
        status: treatments.status,
        createdAt: treatments.createdAt,
        updatedAt: treatments.updatedAt,
      })
      .from(treatments);

    if (categorySlug) {
      treatmentQuery = treatmentQuery.innerJoin(categories, eq(treatments.categoryId as any, categories.id));
      conditions.push(eq(categories.slug, categorySlug));
    }

    return treatmentQuery.where(and(...conditions)).orderBy(asc(treatments.name));
  }

  async getTreatmentBySlug(slug: string) {
    const [treatment] = await db
      .select()
      .from(treatments)
      .where(eq(treatments.slug, slug))
      .limit(1);
    if (!treatment) throw new NotFoundException("Treatment not found");

    const tp = await db
      .select({
        product: products,
      })
      .from(treatmentProducts)
      .innerJoin(products, eq(treatmentProducts.productId, products.id))
      .where(
        and(
          eq(treatmentProducts.treatmentId, treatment.id),
          eq(products.status, "active"),
        ),
      );

    return { ...treatment, products: tp };
  }

  async getProducts(dto: CatalogSearchDto) {
    const offset = (dto.page - 1) * dto.limit;
    const conditions: any[] = [eq(products.status, "active")];

    if (dto.q) {
      conditions.push(
        or(
          ilike(products.name, `%${dto.q}%`),
          ilike(products.description, `%${dto.q}%`),
        ) as any,
      );
    }

    if (dto.prescriptionOnly !== undefined) {
      conditions.push(eq(products.isPrescriptionOnly, dto.prescriptionOnly));
    }

    let sortFn: any = desc(products.createdAt);
    if (dto.sort === "name_asc") sortFn = asc(products.name);
    else if (dto.sort === "name_desc") sortFn = desc(products.name);

    let baseQuery: any = db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        description: products.description,
        isPrescriptionOnly: products.isPrescriptionOnly,
        categoryId: products.categoryId,
        status: products.status,
        createdAt: products.createdAt,
        minPrice: sql`MIN(${productVariants.price})`.mapWith(Number),
        image: sql`(
          SELECT ${productImages.url}
          FROM ${productImages}
          WHERE ${productImages.productId} = ${products.id}
          ORDER BY ${productImages.orderIndex} ASC
          LIMIT 1
        )`.mapWith(String),
      })
      .from(products)
      .leftJoin(productVariants, eq(products.id, productVariants.productId));

    if (dto.category) {
      baseQuery = baseQuery.innerJoin(categories, eq(products.categoryId as any, categories.id));
      conditions.push(eq(categories.slug, dto.category));
    }

    baseQuery = baseQuery.where(and(...conditions)).groupBy(products.id);

    const rows = await baseQuery.orderBy(sortFn).limit(dto.limit).offset(offset);

    let countQuery: any = db.select({ total: count() }).from(products);
    if (dto.category) {
      countQuery = countQuery.innerJoin(categories, eq(products.categoryId as any, categories.id));
    }
    const [countRow] = await countQuery.where(and(...conditions));

    return {
      items: rows,
      total: Number(countRow?.total ?? 0),
      page: dto.page,
      limit: dto.limit,
      totalPages: Math.ceil(Number(countRow?.total ?? 0) / dto.limit),
    };
  }

  async getProductBySlug(slug: string) {
    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.status, "active")))
      .limit(1);
    if (!product) throw new NotFoundException("Product not found");

    const variants = await db
      .select({
        variant: productVariants,
        inv: inventory,
      })
      .from(productVariants)
      .leftJoin(inventory, eq(productVariants.id, inventory.variantId))
      .where(eq(productVariants.productId, product.id));

    const images = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, product.id))
      .orderBy(asc(productImages.orderIndex));

    const category = product.categoryId
      ? (await db.select().from(categories).where(eq(categories.id, product.categoryId)).limit(1))[0]
      : null;

    return { ...product, variants, images, category };
  }

  async getProductReviews(productId: string) {
    const items = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        title: reviews.title,
        body: reviews.body,
        createdAt: reviews.createdAt,
        userFirstName: users.firstName,
      })
      .from(reviews)
      .leftJoin(users, eq(reviews.userId, users.id))
      .where(and(eq(reviews.productId, productId), eq(reviews.status, "approved")))
      .orderBy(desc(reviews.createdAt));

    const total = items.length;
    const averageRating =
      total === 0
        ? 0
        : Math.round((items.reduce((sum, review) => sum + Number(review.rating), 0) / total) * 10) / 10;

    return { items, total, averageRating };
  }

  async createProductReview(
    productId: string,
    userId: string,
    dto: { rating: number; title?: string | null; body?: string | null },
  ) {
    if (!Number.isInteger(dto.rating) || dto.rating < 1 || dto.rating > 5) {
      throw new BadRequestException("Rating must be an integer from 1 to 5");
    }

    const [product] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, productId), eq(products.status, "active")))
      .limit(1);
    if (!product) throw new NotFoundException("Product not found");

    const [existing] = await db
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.userId, userId)))
      .limit(1);
    if (existing) throw new BadRequestException("You have already reviewed this product");

    const [review] = await db
      .insert(reviews)
      .values({
        productId,
        userId,
        rating: dto.rating,
        title: dto.title?.trim() || null,
        body: dto.body?.trim() || null,
        status: "pending",
      })
      .returning();

    return review;
  }

  async getFeaturedProducts(limit: number = 8) {
    return db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        isPrescriptionOnly: products.isPrescriptionOnly,
        image: sql`(
          SELECT ${productImages.url}
          FROM ${productImages}
          WHERE ${productImages.productId} = ${products.id}
          ORDER BY ${productImages.orderIndex} ASC
          LIMIT 1
        )`.mapWith(String),
        minPrice: sql`MIN(${productVariants.price})`.mapWith(Number),
      })
      .from(products)
      .leftJoin(productVariants, eq(products.id, productVariants.productId))
      .where(eq(products.status, "active"))
      .groupBy(products.id)
      .orderBy(desc(products.createdAt))
      .limit(limit);
  }
}
