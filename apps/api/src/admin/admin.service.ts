import { Injectable, BadRequestException, NotFoundException } from "@nestjs/common";
import { db } from "@excelrx/database";
import {
  users,
  userAddresses,
  userRoles,
  roles,
  orders,
  orderItems,
  orderStatusHistory,
  payments,
  refunds,
  invoices,
  coupons,
  couponUsage,
  consultations,
  products,
  productVariants,
  categories,
  treatments,
  inventory,
  auditLogs,
  featureFlags,
  waitlistEmails,
} from "@excelrx/database";
import { eq, and, desc, asc, sql, ilike, or, inArray, count, isNull, gte, lte } from "drizzle-orm";

@Injectable()
export class AdminService {
  async getDashboardStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const [ordersToday] = await db
      .select({ count: count() })
      .from(orders)
      .where(gte(orders.createdAt, today));

    const [revenueToday] = await db
      .select({ total: sql<number>`COALESCE(SUM(${orders.total}), 0)` })
      .from(orders)
      .where(and(eq(orders.status, "paid"), gte(orders.createdAt, today)));

    const [revenueMonth] = await db
      .select({ total: sql<number>`COALESCE(SUM(${orders.total}), 0)` })
      .from(orders)
      .where(and(eq(orders.status, "paid"), gte(orders.createdAt, monthStart)));

    const [totalUsers] = await db
      .select({ count: count() })
      .from(users)
      .where(isNull(users.deletedAt));

    const [pendingConsultations] = await db
      .select({ count: count() })
      .from(consultations)
      .where(eq(consultations.status, "reviewing"));

    const [pendingOrders] = await db
      .select({ count: count() })
      .from(orders)
      .where(eq(orders.status, "payment_pending"));

    const [dispensingOrders] = await db
      .select({ count: count() })
      .from(orders)
      .where(eq(orders.status, "processing"));

    const recentOrders = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        total: orders.total,
        createdAt: orders.createdAt,
        userEmail: users.email,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt))
      .limit(10);

    return {
      ordersToday: Number(ordersToday?.count ?? 0),
      revenueToday: Number(revenueToday?.total ?? 0),
      revenueThisMonth: Number(revenueMonth?.total ?? 0),
      totalUsers: Number(totalUsers?.count ?? 0),
      pendingConsultations: Number(pendingConsultations?.count ?? 0),
      pendingOrders: Number(pendingOrders?.count ?? 0),
      dispensingOrders: Number(dispensingOrders?.count ?? 0),
      recentOrders,
    };
  }

  async listUsers(params: {
    search?: string;
    status?: string;
    role?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: any[] = [isNull(users.deletedAt)];

    if (params.status) {
      conditions.push(eq(users.status, params.status));
    }

    if (params.search) {
      conditions.push(
        or(
          ilike(users.email, `%${params.search}%`),
          ilike(users.firstName, `%${params.search}%`),
          ilike(users.lastName, `%${params.search}%`),
        ) as any,
      );
    }

    if (params.role) {
      conditions.push(
        inArray(
          users.id,
          db
            .select({ userId: userRoles.userId })
            .from(userRoles)
            .innerJoin(roles, eq(userRoles.roleId, roles.id))
            .where(eq(roles.name, params.role)),
        ),
      );
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(and(...conditions));

    const items = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        phone: users.phone,
        emailVerified: users.emailVerified,
        mfaEnabled: users.mfaEnabled,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(and(...conditions))
      .orderBy(desc(users.createdAt))
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    const userIds = items.map((u) => u.id);
    if (userIds.length > 0) {
      const userRoleData = await db
        .select({
          userId: userRoles.userId,
          roleName: roles.name,
        })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(inArray(userRoles.userId, userIds));

      const roleMap = new Map<string, string[]>();
      for (const r of userRoleData) {
        const list = roleMap.get(r.userId) || [];
        list.push(r.roleName);
        roleMap.set(r.userId, list);
      }

      return {
        items: items.map((u) => ({ ...u, roles: roleMap.get(u.id) || [] })),
        total: Number(countResult?.count ?? 0),
      };
    }

    return { items: items.map((u) => ({ ...u, roles: [] as string[] })), total: Number(countResult?.count ?? 0) };
  }

  async getUserById(userId: string) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    const addresses = await db
      .select()
      .from(userAddresses)
      .where(eq(userAddresses.userId, userId));

    const userRoleData = await db
      .select({ roleName: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId));

    const auditLogEntries = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        newData: auditLogs.newData,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .where(eq(auditLogs.actorId, userId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(50);

    return {
      ...user,
      addresses,
      roles: userRoleData.map((r) => r.roleName),
      recentAuditLogs: auditLogEntries,
    };
  }

  async updateUser(userId: string, dto: { status?: string; roles?: string[] }) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    if (dto.status) {
      await db
        .update(users)
        .set({ status: dto.status, updatedAt: new Date() })
        .where(eq(users.id, userId));
    }

    if (dto.roles) {
      await db.delete(userRoles).where(eq(userRoles.userId, userId));
      for (const roleName of dto.roles) {
        const [role] = await db
          .select({ id: roles.id })
          .from(roles)
          .where(eq(roles.name, roleName))
          .limit(1);
        if (role) {
          await db.insert(userRoles).values({ userId, roleId: role.id });
        }
      }
    }

    return this.getUserById(userId);
  }

  async listOrders(params: {
    search?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: any[] = [];
    if (params.status) {
      conditions.push(eq(orders.status, params.status));
    }
    if (params.search) {
      conditions.push(
        or(
          ilike(orders.orderNumber, `%${params.search}%`),
        ) as any,
      );
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(and(...conditions));

    const items = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        userId: orders.userId,
        status: orders.status,
        total: orders.total,
        subtotal: orders.subtotal,
        vatTotal: orders.vatTotal,
        shippingFee: orders.shippingFee,
        currency: orders.currency,
        createdAt: orders.createdAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt))
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    return {
      items,
      total: Number(countResult?.count ?? 0),
    };
  }

  async getOrderDetail(orderId: string) {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!order) throw new NotFoundException("Order not found");

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));

    const history = await db
      .select()
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(desc(orderStatusHistory.createdAt));

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .limit(1);

    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.orderId, orderId))
      .limit(1);

    let refund = null;
    if (payment) {
      const [r] = await db
        .select()
        .from(refunds)
        .where(eq(refunds.paymentId, payment.id))
        .limit(1);
      refund = r || null;
    }

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(users)
      .where(eq(users.id, order.userId))
      .limit(1);

    return { ...order, items, history, payment: payment || null, invoice: invoice || null, refund, user: user || null };
  }

  async listConsultations(params: {
    search?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: any[] = [];
    if (params.status) {
      conditions.push(eq(consultations.status, params.status));
    }
    if (params.search) {
      conditions.push(
        or(ilike(consultations.clinicalNotes, `%${params.search}%`)) as any,
      );
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(consultations)
      .where(and(...conditions));

    const items = await db
      .select({
        id: consultations.id,
        patientId: consultations.patientId,
        doctorId: consultations.doctorId,
        treatmentId: consultations.treatmentId,
        status: consultations.status,
        clinicalNotes: consultations.clinicalNotes,
        rejectionReason: consultations.rejectionReason,
        createdAt: consultations.createdAt,
        patientEmail: users.email,
        patientFirstName: users.firstName,
        patientLastName: users.lastName,
        treatmentName: treatments.name,
      })
      .from(consultations)
      .leftJoin(users, eq(consultations.patientId, users.id))
      .leftJoin(treatments, eq(consultations.treatmentId, treatments.id))
      .where(and(...conditions))
      .orderBy(desc(consultations.createdAt))
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    return { items, total: Number(countResult?.count ?? 0) };
  }

  async listProducts(params: { search?: string; status?: string; limit?: number; offset?: number }) {
    const conditions: any[] = [];
    if (params.status) conditions.push(eq(products.status, params.status));
    if (params.search) {
      conditions.push(
        or(ilike(products.name, `%${params.search}%`), ilike(products.slug, `%${params.search}%`)) as any,
      );
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .where(and(...conditions));

    const items = await db
      .select()
      .from(products)
      .where(and(...conditions))
      .orderBy(desc(products.createdAt))
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    const productIds = items.map((p) => p.id);
    const variants: Record<string, any[]> = {};
    if (productIds.length > 0) {
      const variantData = await db
        .select()
        .from(productVariants)
        .where(inArray(productVariants.productId, productIds));
      for (const v of variantData) {
        const pid = v.productId;
        if (!variants[pid]) variants[pid] = [];
        variants[pid]!.push(v);
      }
    }

    return {
      items: items.map((p) => ({ ...p, variants: variants[p.id] || [] })),
      total: Number(countResult?.count ?? 0),
    };
  }

  async createProduct(dto: {
    name: string;
    slug: string;
    description?: string;
    isPrescriptionOnly?: boolean;
    categoryId?: string;
    status?: string;
  }) {
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, dto.slug))
      .limit(1);
    if (existing) throw new BadRequestException("Product slug already exists");

    const [product] = await db
      .insert(products)
      .values({
        name: dto.name,
        slug: dto.slug,
        description: dto.description || null,
        isPrescriptionOnly: dto.isPrescriptionOnly ?? false,
        categoryId: dto.categoryId || null,
        status: dto.status || "draft",
      })
      .returning();

    return product;
  }

  async updateProduct(productId: string, dto: any) {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    if (!product) throw new NotFoundException("Product not found");

    const updateData: any = { updatedAt: new Date() };
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.isPrescriptionOnly !== undefined) updateData.isPrescriptionOnly = dto.isPrescriptionOnly;
    if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
    if (dto.status !== undefined) updateData.status = dto.status;

    const [updated] = await db
      .update(products)
      .set(updateData)
      .where(eq(products.id, productId))
      .returning();

    return updated;
  }

  async deleteProduct(productId: string) {
    await db
      .update(products)
      .set({ status: "archived", deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(products.id, productId));
    return { message: "Product archived" };
  }

  async createVariant(productId: string, dto: { sku: string; strength?: string; packSize?: string; price: number; status?: string }) {
    const [existing] = await db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(eq(productVariants.sku, dto.sku))
      .limit(1);
    if (existing) throw new BadRequestException("SKU already exists");

    const [variant] = await db
      .insert(productVariants)
      .values({
        productId,
        sku: dto.sku,
        strength: dto.strength || null,
        packSize: dto.packSize || null,
        price: dto.price.toFixed(2),
        status: dto.status || "active",
      })
      .returning();

    return variant;
  }

  async updateVariant(variantId: string, dto: any) {
    const [variant] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
      .limit(1);
    if (!variant) throw new NotFoundException("Variant not found");

    const updateData: any = { updatedAt: new Date() };
    if (dto.sku !== undefined) updateData.sku = dto.sku;
    if (dto.strength !== undefined) updateData.strength = dto.strength;
    if (dto.packSize !== undefined) updateData.packSize = dto.packSize;
    if (dto.price !== undefined) updateData.price = dto.price.toFixed(2);
    if (dto.status !== undefined) updateData.status = dto.status;

    const [updated] = await db
      .update(productVariants)
      .set(updateData)
      .where(eq(productVariants.id, variantId))
      .returning();
    return updated;
  }

  async deleteVariant(variantId: string) {
    const [inv] = await db.select().from(inventory).where(eq(inventory.variantId, variantId)).limit(1);
    if (inv) await db.delete(inventory).where(eq(inventory.variantId, variantId));
    await db.delete(productVariants).where(eq(productVariants.id, variantId));
    return { message: "Variant deleted" };
  }

  async listCategories() {
    return db.select().from(categories).orderBy(asc(categories.orderIndex), asc(categories.name));
  }

  async createCategory(dto: { name: string; slug: string; parentId?: string; orderIndex?: number }) {
    const [category] = await db
      .insert(categories)
      .values({
        name: dto.name,
        slug: dto.slug,
        parentId: dto.parentId || null,
        orderIndex: dto.orderIndex ?? 0,
      })
      .returning();
    return category;
  }

  async updateCategory(categoryId: string, dto: any) {
    const updateData: any = { updatedAt: new Date() };
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.parentId !== undefined) updateData.parentId = dto.parentId;
    if (dto.orderIndex !== undefined) updateData.orderIndex = dto.orderIndex;

    const [updated] = await db
      .update(categories)
      .set(updateData)
      .where(eq(categories.id, categoryId))
      .returning();
    if (!updated) throw new NotFoundException("Category not found");
    return updated;
  }

  async deleteCategory(categoryId: string) {
    await db.delete(categories).where(eq(categories.id, categoryId));
    return { message: "Category deleted" };
  }

  async listTreatments() {
    return db.select().from(treatments).orderBy(asc(treatments.name));
  }

  async createTreatment(dto: { name: string; slug: string; description?: string; categoryId?: string; status?: string }) {
    const [treatment] = await db
      .insert(treatments)
      .values({
        name: dto.name,
        slug: dto.slug,
        description: dto.description || null,
        categoryId: dto.categoryId || null,
        status: dto.status || "active",
      })
      .returning();
    return treatment;
  }

  async updateTreatment(treatmentId: string, dto: any) {
    const updateData: any = { updatedAt: new Date() };
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
    if (dto.status !== undefined) updateData.status = dto.status;

    const [updated] = await db
      .update(treatments)
      .set(updateData)
      .where(eq(treatments.id, treatmentId))
      .returning();
    if (!updated) throw new NotFoundException("Treatment not found");
    return updated;
  }

  async deleteTreatment(treatmentId: string) {
    await db.update(treatments).set({ status: "archived", updatedAt: new Date() }).where(eq(treatments.id, treatmentId));
    return { message: "Treatment archived" };
  }

  async listCoupons(params?: { limit?: number; offset?: number }) {
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(coupons);

    const items = await db
      .select()
      .from(coupons)
      .orderBy(desc(coupons.createdAt))
      .limit(params?.limit || 20)
      .offset(params?.offset || 0);

    return { items, total: Number(countResult?.count ?? 0) };
  }

  async createCoupon(dto: {
    code: string;
    type: "percentage" | "fixed_amount";
    value: number;
    minOrder?: number;
    maxUses?: number;
    expiresAt?: string;
  }) {
    const [existing] = await db
      .select({ id: coupons.id })
      .from(coupons)
      .where(eq(coupons.code, dto.code))
      .limit(1);
    if (existing) throw new BadRequestException("Coupon code already exists");

    const [coupon] = await db
      .insert(coupons)
      .values({
        code: dto.code.toUpperCase(),
        type: dto.type,
        value: dto.value.toFixed(2),
        minOrder: dto.minOrder?.toFixed(2) || "0.00",
        maxUses: dto.maxUses || null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        isActive: 1,
      })
      .returning();
    return coupon;
  }

  async updateCoupon(couponId: string, dto: any) {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(eq(coupons.id, couponId))
      .limit(1);
    if (!coupon) throw new NotFoundException("Coupon not found");

    const updateData: any = { updatedAt: new Date() };
    if (dto.code !== undefined) updateData.code = dto.code.toUpperCase();
    if (dto.type !== undefined) updateData.type = dto.type;
    if (dto.value !== undefined) updateData.value = dto.value.toFixed(2);
    if (dto.minOrder !== undefined) updateData.minOrder = dto.minOrder.toFixed(2);
    if (dto.maxUses !== undefined) updateData.maxUses = dto.maxUses;
    if (dto.expiresAt !== undefined) updateData.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive ? 1 : 0;

    const [updated] = await db
      .update(coupons)
      .set(updateData)
      .where(eq(coupons.id, couponId))
      .returning();
    return updated;
  }

  async deleteCoupon(couponId: string) {
    await db.delete(couponUsage).where(eq(couponUsage.couponId, couponId));
    await db.delete(coupons).where(eq(coupons.id, couponId));
    return { message: "Coupon deleted" };
  }

  async listAuditLogs(params: { limit?: number; offset?: number; search?: string }) {
    const conditions: any[] = [];
    if (params.search) {
      conditions.push(
        or(
          ilike(auditLogs.action, `%${params.search}%`),
          ilike(auditLogs.entityType, `%${params.search}%`),
        ) as any,
      );
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(auditLogs)
      .where(and(...conditions));

    const items = await db
      .select({
        id: auditLogs.id,
        actorId: auditLogs.actorId,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        newData: auditLogs.newData,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
        actorEmail: users.email,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .where(and(...conditions))
      .orderBy(desc(auditLogs.createdAt))
      .limit(params.limit || 50)
      .offset(params.offset || 0);

    return { items, total: Number(countResult?.count ?? 0) };
  }

  async listFeatureFlags() {
    return db.select().from(featureFlags).orderBy(asc(featureFlags.key));
  }

  async updateFeatureFlag(flagId: string, dto: { enabled?: boolean; description?: string }) {
    const [flag] = await db
      .select()
      .from(featureFlags)
      .where(eq(featureFlags.id, flagId))
      .limit(1);
    if (!flag) throw new NotFoundException("Feature flag not found");

    const updateData: any = { updatedAt: new Date() };
    if (dto.enabled !== undefined) updateData.enabled = dto.enabled;
    if (dto.description !== undefined) updateData.description = dto.description;

    const [updated] = await db
      .update(featureFlags)
      .set(updateData)
      .where(eq(featureFlags.id, flagId))
      .returning();
    return updated;
  }

  async listWaitlist(params: { limit?: number; offset?: number; status?: string }) {
    const conditions: any[] = [];
    if (params.status) conditions.push(eq(waitlistEmails.status, params.status));

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(waitlistEmails)
      .where(and(...conditions));

    const items = await db
      .select()
      .from(waitlistEmails)
      .where(and(...conditions))
      .orderBy(desc(waitlistEmails.createdAt))
      .limit(params.limit || 50)
      .offset(params.offset || 0);

    return { items, total: Number(countResult?.count ?? 0) };
  }

  async exportWaitlistCsv() {
    const items = await db
      .select()
      .from(waitlistEmails)
      .where(eq(waitlistEmails.status, "verified"))
      .orderBy(desc(waitlistEmails.createdAt));

    const header = "Email,Status,IP Address,Verified At,Created At";
    const rows = items.map((i) =>
      [i.email, i.status, i.ipAddress || "", i.verifiedAt?.toISOString() || "", i.createdAt?.toISOString() || ""].join(","),
    );
    return [header, ...rows].join("\n");
  }

  async listSupportTickets(_params: { limit?: number; offset?: number; status?: string }) {
    return { items: [], total: 0 };
  }

  async getHealth() {
    let dbStatus = "healthy";
    try {
      await db.execute(sql`SELECT 1`);
    } catch {
      dbStatus = "unhealthy";
    }

    const [userCount] = await db.select({ count: count() }).from(users);
    const [orderCount] = await db.select({ count: count() }).from(orders);
    const [productCount] = await db.select({ count: count() }).from(products).where(eq(products.status, "active"));

    return {
      status: dbStatus === "healthy" ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      database: dbStatus,
      service: "excelrx-api",
      version: process.env.npm_package_version || "1.0.0",
      counts: {
        users: Number(userCount?.count ?? 0),
        orders: Number(orderCount?.count ?? 0),
        products: Number(productCount?.count ?? 0),
      },
    };
  }

  async listReviews(_params: { limit?: number; offset?: number; status?: string }) {
    return { items: [], total: 0 };
  }

  async moderateReview(_reviewId: string, _dto: { status: string }) {
    throw new NotFoundException("Reviews module not yet available");
  }
}
