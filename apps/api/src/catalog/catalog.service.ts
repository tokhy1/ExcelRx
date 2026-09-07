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
  doctors,
  pharmacists,
  users,
} from "@excelrx/database";
import { eq, and, like, ilike, sql, desc, asc, count, inArray, or } from "drizzle-orm";
import { getPublicMediaUrl } from "@excelrx/storage";
import type { CatalogSearchDto } from "@excelrx/types";

/**
 * Product images are stored primarily in the `product_images` gallery, but the
 * admin editor also lets staff set a single `metadata.imageUrl`. The storefront
 * needs ONE consistent image source, so resolve gallery-first and fall back to
 * the metadata URL. This keeps every image consumer (cards, home, detail,
 * related) correct without per-screen workarounds.
 */
function resolveMetaImageUrl(metadata: unknown): string | null {
  if (!metadata) return null;
  let parsed: any = metadata;
  if (typeof metadata === "string") {
    try {
      parsed = JSON.parse(metadata);
    } catch {
      return null;
    }
  }
  if (Array.isArray(parsed)) parsed = parsed[0];
  const url = parsed?.imageUrl;
  return typeof url === "string" && url.length > 0 ? url : null;
}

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
        metadata: products.metadata,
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
      items: rows.map((r: any) => ({ ...r, image: r.image || resolveMetaImageUrl(r.metadata) })),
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

    const rawVariants = await db
      .select({
        variant: productVariants,
        inv: inventory,
      })
      .from(productVariants)
      .leftJoin(inventory, eq(productVariants.id, inventory.variantId))
      .where(eq(productVariants.productId, product.id));

    const variants = rawVariants.map((row) => ({
      variant: row.variant,
      inv: row.inv ?? { variantId: row.variant.id, quantity: 0, lowStockThreshold: 10 },
    }));

    const images = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, product.id))
      .orderBy(asc(productImages.orderIndex));

    const category = product.categoryId
      ? (await db.select().from(categories).where(eq(categories.id, product.categoryId)).limit(1))[0]
      : null;

    const [linkedTreatment] = await db
      .select({ slug: treatments.slug })
      .from(treatmentProducts)
      .innerJoin(treatments, eq(treatmentProducts.treatmentId, treatments.id))
      .where(eq(treatmentProducts.productId, product.id))
      .limit(1);

    const imageList =
      images.length > 0
        ? images
        : (() => {
            const u = resolveMetaImageUrl(product.metadata);
            return u ? [{ id: "meta", url: u, altText: product.name }] : [];
          })();
    return { ...product, variants, images: imageList, image: imageList[0]?.url ?? null, category, treatmentSlug: linkedTreatment?.slug ?? null };
  }

  async getFeaturedProducts(limit: number = 8) {
    const rows = await db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        isPrescriptionOnly: products.isPrescriptionOnly,
        metadata: products.metadata,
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
    return rows.map((r: any) => ({ ...r, image: r.image || resolveMetaImageUrl(r.metadata) }));
  }

  async getTeam() {
    const doctorRows = await db
      .select({
        id: doctors.id,
        userId: doctors.userId,
        gmcNumber: doctors.gmcNumber,
        specialties: doctors.specialties,
        bio: doctors.bio,
        portraitImageKey: doctors.portraitImageKey,
        verificationStatus: doctors.verificationStatus,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(doctors)
      .innerJoin(users, eq(doctors.userId, users.id))
      .where(eq(doctors.verificationStatus, "verified"));

    const pharmacistRows = await db
      .select({
        id: pharmacists.id,
        userId: pharmacists.userId,
        gphcNumber: pharmacists.gphcNumber,
        portraitImageKey: pharmacists.portraitImageKey,
        verificationStatus: pharmacists.verificationStatus,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(pharmacists)
      .innerJoin(users, eq(pharmacists.userId, users.id))
      .where(eq(pharmacists.verificationStatus, "verified"));

    return {
      doctors: doctorRows.map((d) => ({
        id: d.id,
        name: `Dr ${d.firstName || ""} ${d.lastName || ""}`.trim(),
        role: "Clinical Prescriber",
        registrationBody: "General Medical Council",
        registrationNumber: d.gmcNumber,
        bio: d.bio,
        specialties: d.specialties,
        portraitImageUrl: d.portraitImageKey ? getPublicMediaUrl(d.portraitImageKey) || null : null,
        verificationStatus: d.verificationStatus,
      })),
      pharmacists: pharmacistRows.map((p) => ({
        id: p.id,
        name: `${p.firstName || ""} ${p.lastName || ""}`.trim(),
        role: "Superintendent Pharmacist",
        registrationBody: "General Pharmaceutical Council",
        registrationNumber: p.gphcNumber,
        portraitImageUrl: p.portraitImageKey ? getPublicMediaUrl(p.portraitImageKey) || null : null,
        verificationStatus: p.verificationStatus,
      })),
    };
  }
}
