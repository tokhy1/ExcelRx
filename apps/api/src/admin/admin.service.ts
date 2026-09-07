import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from "@nestjs/common";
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
  consultations,
  doctors,
  products,
  productVariants,
  productImages,
  categories,
  treatments,
  treatmentProducts,
  inventory,
  auditLogs,
  featureFlags,
  waitlistEmails,
  blogPosts,
  blogCategories,
  blogTags,
  blogPostTags,
  seoMetadata,
  questionnaireTemplates,
  questionnaireQuestions,
  questionnaireResponses,
  medicalHistory,
  supportTickets,
  supportTicketReplies,
  settings,
  sessions,
  refreshTokens,
  emailVerifications,
  prescriptions,
  pharmacists,
} from "@excelrx/database";
import { eq, and, desc, asc, sql, ilike, or, inArray, count, isNull, gte, lte, ne, type SQL } from "drizzle-orm";
import * as argon2 from "argon2";
import { JwtPayload } from "../common/decorators/current-user.decorator";
import { generateOpaqueToken } from "@excelrx/utils";
import { loadRoleNames } from "../auth/services/auth.utils";
import { AUDIT_ACTIONS, inventoryMovements } from "@excelrx/database";
import { AuditService } from "../audit/audit.module";
import { EmailService } from "../email/email.service";
import { JwtService } from "@nestjs/jwt";
import { assertAssignableRoles, validateUserUpdateSecurity } from "./admin-security.util";
import { formatQuestionnaireAnswer } from "../lib/questionnaire-display";
import { randomUUID } from "node:crypto";
import { getPublicMediaUrl } from "@excelrx/storage";
import type * as adminDto from "./dto/admin.dto";

@Injectable()
export class AdminService {
  private readonly jwtService: JwtService;
  private readonly auditService: AuditService;
  private readonly emailService?: EmailService;

  constructor(jwtService?: JwtService, auditService?: AuditService, emailService?: EmailService) {
    this.jwtService = jwtService || new JwtService();
    this.auditService = auditService || ({ log: async () => {} } as AuditService);
    this.emailService = emailService;
  }

  async impersonateUser(targetUserId: string, currentUser: JwtPayload) {
    if (currentUser.isImpersonated) {
      throw new ForbiddenException("Cannot impersonate while already impersonating another user");
    }

    const canImpersonate =
      currentUser.permissions?.includes("users:impersonate") ||
      currentUser.roles.includes("SuperAdmin");
    if (!canImpersonate) {
      throw new ForbiddenException("Only SuperAdmin can impersonate users");
    }

    if (targetUserId === currentUser.sub) {
      throw new BadRequestException("Cannot impersonate yourself");
    }

    const [targetUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!targetUser) throw new NotFoundException("User not found");
    if (targetUser.status !== "active") throw new BadRequestException("Cannot impersonate an inactive user");

    return db.transaction(async (tx) => {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.userId, currentUser.sub), isNull(refreshTokens.revokedAt)));
      await tx
        .delete(sessions)
        .where(eq(sessions.userId, currentUser.sub));

      const sessionExpiresAt = new Date();
      sessionExpiresAt.setDate(sessionExpiresAt.getDate() + 7);

      const [session] = await tx
        .insert(sessions)
        .values({
          userId: targetUser.id,
          expiresAt: sessionExpiresAt,
          ipAddress: null,
          userAgent: null,
          isImpersonated: true,
          impersonatedBy: currentUser.sub,
        })
        .returning({ id: sessions.id });

      if (!session) {
        throw new Error("Failed to create session");
      }

      const familyId = randomUUID();
      const refresh = await generateOpaqueToken();
      const refreshExpiresAt = new Date();
      refreshExpiresAt.setDate(refreshExpiresAt.getDate() + 7);

      await tx.insert(refreshTokens).values({
        userId: targetUser.id,
        sessionId: session.id,
        tokenLookupHash: refresh.lookupHash,
        tokenHash: refresh.argonHash,
        familyId,
        expiresAt: refreshExpiresAt,
      });

      const roleNames = await loadRoleNames(tx, targetUser.id);
      const accessToken = this.jwtService.sign(
        {
          sub: targetUser.id,
          email: targetUser.email,
          roles: roleNames,
          tokenVersion: targetUser.tokenVersion,
          sessId: session.id,
          isImpersonated: true,
          impersonatedBy: currentUser.sub,
        },
        { expiresIn: 900 },
      );

      await this.auditService.log({
        actorId: currentUser.sub,
        action: AUDIT_ACTIONS.USER_IMPERSONATED,
        entityType: "user",
        entityId: targetUser.id,
        newData: {
          sessionId: session.id,
          impersonatedBy: currentUser.sub,
          impersonatedAs: targetUser.email,
          targetUserId: targetUser.id,
        },
      });

      return { accessToken, refreshToken: refresh.raw };
    });
  }

  async stopImpersonation(targetUserId: string, currentUser: JwtPayload) {
    if (!currentUser.sessId || !currentUser.isImpersonated || !currentUser.impersonatedBy) {
      throw new BadRequestException("Current session is not an impersonated session");
    }
    if (currentUser.sub !== targetUserId) {
      throw new BadRequestException("Impersonated user does not match the requested target user");
    }
    const impersonatedSessionId = currentUser.sessId;
    const impersonatedBy = currentUser.impersonatedBy;

    const [session] = await db
      .select({
        id: sessions.id,
        userId: sessions.userId,
        isImpersonated: sessions.isImpersonated,
        impersonatedBy: sessions.impersonatedBy,
      })
      .from(sessions)
      .where(eq(sessions.id, impersonatedSessionId))
      .limit(1);

    if (!session?.isImpersonated || session.impersonatedBy !== impersonatedBy) {
      throw new BadRequestException("Current session is not an impersonated session");
    }

    const [adminUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, impersonatedBy))
      .limit(1);

    if (!adminUser) throw new NotFoundException("Original administrator not found");
    if (adminUser.status !== "active") throw new BadRequestException("Original administrator is not active");

    return db.transaction(async (tx) => {
      await tx.delete(sessions).where(eq(sessions.id, impersonatedSessionId));

      const sessionExpiresAt = new Date();
      sessionExpiresAt.setDate(sessionExpiresAt.getDate() + 7);

      const [restoredSession] = await tx
        .insert(sessions)
        .values({
          userId: adminUser.id,
          expiresAt: sessionExpiresAt,
          ipAddress: null,
          userAgent: null,
          isImpersonated: false,
          impersonatedBy: null,
        })
        .returning({ id: sessions.id });

      if (!restoredSession) {
        throw new Error("Failed to create restored administrator session");
      }

      const refresh = await generateOpaqueToken();
      const refreshExpiresAt = new Date();
      refreshExpiresAt.setDate(refreshExpiresAt.getDate() + 7);

      await tx.insert(refreshTokens).values({
        userId: adminUser.id,
        sessionId: restoredSession.id,
        tokenLookupHash: refresh.lookupHash,
        tokenHash: refresh.argonHash,
        familyId: randomUUID(),
        expiresAt: refreshExpiresAt,
      });

      const roleNames = await loadRoleNames(tx, adminUser.id);
      const accessToken = this.jwtService.sign(
        {
          sub: adminUser.id,
          email: adminUser.email,
          roles: roleNames,
          tokenVersion: adminUser.tokenVersion,
          sessId: restoredSession.id,
          isImpersonated: false,
        },
        { expiresIn: 900 },
      );

      await this.auditService.log({
        actorId: adminUser.id,
        action: AUDIT_ACTIONS.USER_IMPERSONATION_STOPPED,
        entityType: "user",
        entityId: targetUserId,
        newData: {
          restoredSessionId: restoredSession.id,
          endedSessionId: impersonatedSessionId,
          targetUserId,
        },
      });

      return { accessToken, refreshToken: refresh.raw };
    });
  }

  async getBadges() {
    const [waitlistCount] = await db.select({ count: count() }).from(waitlistEmails).where(eq(waitlistEmails.status, "pending"));
    const [ticketsCount] = await db.select({ count: count() }).from(supportTickets).where(eq(supportTickets.status, "open"));
    const [consultationsCount] = await db.select({ count: count() }).from(consultations).where(or(eq(consultations.status, "reviewing"), eq(consultations.status, "pending")));
    const [ordersPendingCount] = await db.select({ count: count() }).from(orders).where(or(eq(orders.status, "payment_pending"), eq(orders.status, "paid")));
    const [dispensingCount] = await db.select({ count: count() }).from(prescriptions).where(eq(prescriptions.status, "issued"));
    const [lowStockCount] = await db.select({ count: count() }).from(inventory).where(sql`${inventory.quantity} <= ${inventory.lowStockThreshold}`);
    const [categoriesCount] = await db.select({ count: count() }).from(categories);

    const pendingCons = Number(consultationsCount?.count || 0);
    const dispensing = Number(dispensingCount?.count || 0);
    const tickets = Number(ticketsCount?.count || 0);
    const lowStock = Number(lowStockCount?.count || 0);
    const waitlist = Number(waitlistCount?.count || 0);
    const pendingOrders = Number(ordersPendingCount?.count || 0);

    const totalActionItems = pendingCons + dispensing + tickets + lowStock;

    return {
      dashboard: totalActionItems,
      orders: pendingOrders,
      consultations: pendingCons,
      dispensing: dispensing,
      lowStock,
      supportTickets: tickets,
      waitlist,
      categories: Number(categoriesCount?.count || 0),
    };
  }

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
      .where(or(eq(consultations.status, "reviewing"), eq(consultations.status, "pending")));

    const [pendingOrders] = await db
      .select({ count: count() })
      .from(orders)
      .where(eq(orders.status, "payment_pending"));

    const [dispensingOrders] = await db
      .select({ count: count() })
      .from(prescriptions)
      .where(eq(prescriptions.status, "issued"));

    const [dispensedTodayCount] = await db
      .select({ count: count() })
      .from(prescriptions)
      .where(and(eq(prescriptions.status, "dispensed"), gte(prescriptions.dispensedAt, today)));

    const recentOrders = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        total: orders.total,
        createdAt: orders.createdAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt))
      .limit(10);

    const [lowStock] = await db
      .select({ count: count() })
      .from(inventory)
      .where(sql`${inventory.quantity} <= ${inventory.lowStockThreshold}`);

    const [openTickets] = await db
      .select({ count: count() })
      .from(supportTickets)
      .where(eq(supportTickets.status, "open"));

    const [urgentTickets] = await db
      .select({ count: count() })
      .from(supportTickets)
      .where(and(eq(supportTickets.priority, "urgent"), ne(supportTickets.status, "closed")));

    // 7-day daily trend (real database data)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const pastOrders = await db
      .select({
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(gte(orders.createdAt, sevenDaysAgo));

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const chartData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = dayNames[d.getDay()];
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const dateKey = `${yyyy}-${mm}-${dd}`;

      const dayOrders = pastOrders.filter((o) => {
        const od = new Date(o.createdAt);
        const oKey = `${od.getFullYear()}-${String(od.getMonth() + 1).padStart(2, "0")}-${String(od.getDate()).padStart(2, "0")}`;
        return oKey === dateKey;
      });

      const dayRevenue = dayOrders
        .filter((o) => o.status === "paid" || o.status === "dispensed" || o.status === "shipped" || o.status === "delivered" || o.status === "completed")
        .reduce((sum, o) => sum + parseFloat(o.total || "0"), 0);

      chartData.push({
        day: dayStr,
        date: dateKey,
        revenue: Math.round(dayRevenue * 100) / 100,
        orders: dayOrders.length,
      });
    }

    // Recent pending consultations (for clinical review queue)
    const recentConsultations = await db
      .select({
        id: consultations.id,
        patientId: consultations.patientId,
        treatmentId: consultations.treatmentId,
        status: consultations.status,
        startedAt: consultations.startedAt,
        createdAt: consultations.createdAt,
        patientEmail: users.email,
        patientFirstName: users.firstName,
        patientLastName: users.lastName,
        treatmentName: treatments.name,
      })
      .from(consultations)
      .leftJoin(users, eq(consultations.patientId, users.id))
      .leftJoin(treatments, eq(consultations.treatmentId, treatments.id))
      .where(or(eq(consultations.status, "reviewing"), eq(consultations.status, "pending")))
      .orderBy(desc(consultations.createdAt))
      .limit(10);

    // Recent prescriptions awaiting dispensing (for pharmacist queue)
    const recentPrescriptions = await db
      .select({
        id: prescriptions.id,
        consultationId: prescriptions.consultationId,
        doctorId: prescriptions.doctorId,
        status: prescriptions.status,
        issuedAt: prescriptions.issuedAt,
        patientEmail: users.email,
        patientFirstName: users.firstName,
        patientLastName: users.lastName,
        treatmentName: treatments.name,
      })
      .from(prescriptions)
      .innerJoin(consultations, eq(prescriptions.consultationId, consultations.id))
      .leftJoin(users, eq(consultations.patientId, users.id))
      .leftJoin(treatments, eq(consultations.treatmentId, treatments.id))
      .where(eq(prescriptions.status, "issued"))
      .orderBy(desc(prescriptions.issuedAt))
      .limit(10);

    // Recent open support tickets (for support queue)
    const recentTickets = await db
      .select({
        id: supportTickets.id,
        subject: supportTickets.subject,
        status: supportTickets.status,
        priority: supportTickets.priority,
        createdAt: supportTickets.createdAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(supportTickets)
      .leftJoin(users, eq(supportTickets.userId, users.id))
      .where(eq(supportTickets.status, "open"))
      .orderBy(desc(supportTickets.createdAt))
      .limit(10);

    return {
      ordersToday: Number(ordersToday?.count ?? 0),
      revenueToday: Number(revenueToday?.total ?? 0),
      revenueThisMonth: Number(revenueMonth?.total ?? 0),
      totalUsers: Number(totalUsers?.count ?? 0),
      pendingConsultations: Number(pendingConsultations?.count ?? 0),
      pendingOrders: Number(pendingOrders?.count ?? 0),
      dispensingOrders: Number(dispensingOrders?.count ?? 0),
      dispensedToday: Number(dispensedTodayCount?.count ?? 0),
      lowStockCount: Number(lowStock?.count ?? 0),
      openTickets: Number(openTickets?.count ?? 0),
      urgentTickets: Number(urgentTickets?.count ?? 0),
      recentOrders,
      recentConsultations,
      recentPrescriptions,
      recentTickets,
      chartData,
    };
  }

  async listInventory(params: { search?: string; stockStatus?: string; limit?: number; offset?: number }) {
    const conditions: (SQL | undefined)[] = [];
    if (params.search) {
      conditions.push(
        or(
          ilike(products.name, `%${params.search}%`),
          ilike(products.slug, `%${params.search}%`),
          ilike(productVariants.sku, `%${params.search}%`),
          ilike(productVariants.strength, `%${params.search}%`),
          ilike(productVariants.packSize, `%${params.search}%`),
        ),
      );
    }

    // Stock-status filters operate on COALESCE so untracked (NULL) rows are treated as 0
    if (params.stockStatus === "low_stock") {
      conditions.push(
        sql`COALESCE(${inventory.quantity}, 0) > 0 AND COALESCE(${inventory.quantity}, 0) <= COALESCE(${inventory.lowStockThreshold}, 10)`,
      );
    } else if (params.stockStatus === "out_of_stock") {
      conditions.push(sql`COALESCE(${inventory.quantity}, 0) <= 0`);
    } else if (params.stockStatus === "in_stock") {
      conditions.push(sql`COALESCE(${inventory.quantity}, 0) > COALESCE(${inventory.lowStockThreshold}, 10)`);
    }

    // LEFT JOIN so variants with no inventory row are still visible (zero stock)
    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
      .where(and(...conditions));

    const items = await db
      .select({
        id: sql<string>`COALESCE(${inventory.id}, ${productVariants.id})`,
        variantId: productVariants.id,
        productId: products.id,
        productName: products.name,
        sku: productVariants.sku,
        strength: productVariants.strength,
        packSize: productVariants.packSize,
        quantity: sql<number>`COALESCE(${inventory.quantity}, 0)`,
        reservedQuantity: sql<number>`COALESCE(${inventory.reservedQuantity}, 0)`,
        lowStockThreshold: sql<number>`COALESCE(${inventory.lowStockThreshold}, 10)`,
        updatedAt: inventory.updatedAt,
      })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .leftJoin(inventory, eq(inventory.variantId, productVariants.id))
      .where(and(...conditions))
      .orderBy(products.name, productVariants.sku)
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    return {
      items: items.map((i) => ({
        ...i,
        available: i.quantity - i.reservedQuantity,
        stockStatus:
          i.quantity <= 0 ? "out_of_stock" : i.quantity <= i.lowStockThreshold ? "low_stock" : "in_stock",
      })),
      total: Number(countResult?.count ?? 0),
    };
  }

  async updateInventory(
    variantId: string,
    dto: adminDto.UpdateInventoryDto,
    currentUser: JwtPayload,
  ) {
    const [variant] = await db
      .select({ id: productVariants.id, productId: productVariants.productId })
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
      .limit(1);
    if (!variant) throw new NotFoundException("Variant not found");

    const [existing] = await db
      .select({ id: inventory.id, quantity: inventory.quantity })
      .from(inventory)
      .where(eq(inventory.variantId, variantId))
      .limit(1);

    const oldQty = existing?.quantity ?? 0;
    const newQty = dto.quantity !== undefined ? dto.quantity : oldQty;

    const values: { quantity?: number; lowStockThreshold?: number; updatedAt: Date } = { updatedAt: new Date() };
    if (dto.quantity !== undefined) values.quantity = dto.quantity;
    if (dto.lowStockThreshold !== undefined) values.lowStockThreshold = dto.lowStockThreshold;

    const [updated] = existing
      ? await db.update(inventory).set(values).where(eq(inventory.variantId, variantId)).returning()
      : await db
          .insert(inventory)
          .values({ variantId, quantity: dto.quantity ?? 0, lowStockThreshold: dto.lowStockThreshold ?? 10 })
          .returning();
    if (!updated) throw new NotFoundException("Variant not found");

    // Write a movement ledger row for every inventory change.
    // The unique index on (source_type, source_id, variant_id) is not applied here
    // because admin adjustments carry a timestamp-based sourceId to allow multiple
    // adjustments to the same variant without conflicting.
    const movementSourceId = `admin:${currentUser.sub}:${Date.now()}`;
    await db
      .insert(inventoryMovements)
      .values({
        variantId,
        delta: newQty - oldQty,
        quantityBefore: oldQty,
        quantityAfter: newQty,
        reason: dto.reason || "admin_adjustment",
        sourceType: "admin_adjustment",
        sourceId: movementSourceId,
        actorId: currentUser.sub,
      })
      .onConflictDoNothing();

    await db.insert(auditLogs).values({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_INVENTORY_UPDATED,
      entityType: "inventory",
      entityId: updated.id,
      newData: { variantId, ...values },
    });

    return {
      ...updated,
      available: updated.quantity - updated.reservedQuantity,
      stockStatus:
        updated.quantity <= 0 ? "out_of_stock" : updated.quantity <= updated.lowStockThreshold ? "low_stock" : "in_stock",
    };
  }

  async getInventoryHistory(variantId: string) {
    // Read from the movements ledger which stores explicit before/after/delta per operation.
    const movements = await db
      .select({
        id: inventoryMovements.id,
        delta: inventoryMovements.delta,
        quantityBefore: inventoryMovements.quantityBefore,
        quantityAfter: inventoryMovements.quantityAfter,
        reason: inventoryMovements.reason,
        sourceType: inventoryMovements.sourceType,
        sourceId: inventoryMovements.sourceId,
        actorId: inventoryMovements.actorId,
        actorEmail: users.email,
        createdAt: inventoryMovements.createdAt,
      })
      .from(inventoryMovements)
      .leftJoin(users, eq(inventoryMovements.actorId, users.id))
      .where(eq(inventoryMovements.variantId, variantId))
      .orderBy(desc(inventoryMovements.createdAt))
      .limit(100);

    return movements.map((m) => ({
      id: m.id,
      date: m.createdAt,
      delta: m.delta,
      quantityBefore: m.quantityBefore,
      quantityAfter: m.quantityAfter,
      reason: m.reason,
      sourceType: m.sourceType,
      user: m.actorEmail || m.actorId || "System",
    }));
  }

  async listUsers(params: {
    search?: string;
    status?: string;
    role?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: (SQL | undefined)[] = [isNull(users.deletedAt)];

    if (params.status) {
      conditions.push(eq(users.status, params.status));
    }

    if (params.search) {
      conditions.push(
        or(
          ilike(users.email, `%${params.search}%`),
          ilike(users.firstName, `%${params.search}%`),
          ilike(users.lastName, `%${params.search}%`),
        ),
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

    const [doctorProfile] = await db
      .select()
      .from(doctors)
      .where(eq(doctors.userId, userId))
      .limit(1);

    const [pharmacistProfile] = await db
      .select()
      .from(pharmacists)
      .where(eq(pharmacists.userId, userId))
      .limit(1);

    const clinicalProfile = doctorProfile
      ? {
          type: "doctor" as const,
          id: doctorProfile.id,
          gmcNumber: doctorProfile.gmcNumber,
          bio: doctorProfile.bio,
          specialties: doctorProfile.specialties,
          portraitImageKey: doctorProfile.portraitImageKey,
          portraitImageUrl: doctorProfile.portraitImageKey
            ? getPublicMediaUrl(doctorProfile.portraitImageKey)
            : null,
          verificationStatus: doctorProfile.verificationStatus,
        }
      : pharmacistProfile
      ? {
          type: "pharmacist" as const,
          id: pharmacistProfile.id,
          gphcNumber: pharmacistProfile.gphcNumber,
          portraitImageKey: pharmacistProfile.portraitImageKey,
          portraitImageUrl: pharmacistProfile.portraitImageKey
            ? getPublicMediaUrl(pharmacistProfile.portraitImageKey)
            : null,
          verificationStatus: pharmacistProfile.verificationStatus,
        }
      : null;

    return {
      ...user,
      passwordHash: undefined,
      mfaSecret: undefined,
      addresses,
      roles: userRoleData.map((r) => r.roleName),
      clinicalProfile,
      recentAuditLogs: auditLogEntries,
    };
  }

  async createUser(
    dto: { email: string; password: string; firstName?: string; lastName?: string; roles?: string[] },
    currentUser: JwtPayload,
  ) {
    const email = dto.email.toLowerCase().trim();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) throw new BadRequestException("Email already registered");

    if (dto.roles?.includes("SuperAdmin") && !currentUser.roles.includes("SuperAdmin")) {
      throw new ForbiddenException("Only SuperAdmin can assign the SuperAdmin role");
    }

    if (dto.roles) {
      assertAssignableRoles(dto.roles);
    }

    const STAFF_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"];
    const requestedRoles = dto.roles || ["User"];
    const isStaff = requestedRoles.some((r) => STAFF_ROLES.includes(r));
    const staffDomain = (process.env.STAFF_EMAIL_DOMAIN || "excelrx.co.uk").toLowerCase();

    if (isStaff) {
      if (!email.endsWith(`@${staffDomain}`)) {
        throw new BadRequestException(`Staff user email must belong to the @${staffDomain} domain.`);
      }
    }

    if (dto.password.length < 8) throw new BadRequestException("Password must be at least 8 characters");

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const [user] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        firstName: dto.firstName || null,
        lastName: dto.lastName || null,
        status: "active",
        emailVerified: false,
        mustChangePassword: isStaff ? true : false,
      })
      .returning();

    if (!user) throw new BadRequestException("Failed to create user");

    if (dto.roles && dto.roles.length > 0) {
      for (const roleName of dto.roles) {
        const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.name, roleName)).limit(1);
        if (role) {
          await db.insert(userRoles).values({ userId: user.id, roleId: role.id, assignedBy: currentUser.sub });
        }
      }
    } else {
      const [userRole] = await db.select({ id: roles.id }).from(roles).where(eq(roles.name, "User")).limit(1);
      if (userRole) {
        await db.insert(userRoles).values({ userId: user.id, roleId: userRole.id, assignedBy: currentUser.sub });
      }
    }

    // Generate email verification token
    const token = await generateOpaqueToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    await db.insert(emailVerifications).values({
      userId: user.id,
      tokenLookupHash: token.lookupHash,
      tokenHash: token.argonHash,
      expiresAt,
    });

    if (this.emailService && typeof this.emailService.sendVerificationEmail === "function") {
      await this.emailService
        .sendVerificationEmail(user.email, token.raw, user.firstName || undefined)
        .catch(() => {});
    }

    await db.insert(auditLogs).values({
      actorId: currentUser.sub,
      action: "user.created",
      entityType: "user",
      entityId: user.id,
      newData: { email: user.email, roles: requestedRoles, isStaff, mustChangePassword: isStaff },
    });

    return this.getUserById(user.id);
  }

  async updateUser(
    userId: string,
    dto: { status?: string; roles?: string[] },
    currentUser: JwtPayload,
  ) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) throw new NotFoundException("User not found");

    const targetRoleRows = await db
      .select({ roleName: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId));
    const targetRoleNames = targetRoleRows.map((r) => r.roleName);

    validateUserUpdateSecurity({
      targetUserId: userId,
      targetRoles: targetRoleNames,
      requestedRoles: dto.roles,
      requestedStatus: dto.status,
      currentUser,
    });

    if (dto.status) {
      await db
        .update(users)
        .set({ status: dto.status, updatedAt: new Date() })
        .where(eq(users.id, userId));

      await db.insert(auditLogs).values({
        actorId: currentUser.sub,
        action: "user.status_changed",
        entityType: "user",
        entityId: userId,
        oldData: { status: user.status },
        newData: { status: dto.status },
      });
    }

    if (dto.roles) {
      const roleNames = dto.roles;
      await db.transaction(async (tx) => {
        await tx.delete(userRoles).where(eq(userRoles.userId, userId));
        for (const roleName of roleNames) {
          const [role] = await tx
            .select({ id: roles.id })
            .from(roles)
            .where(eq(roles.name, roleName))
            .limit(1);
          if (role) {
            await tx.insert(userRoles).values({ userId, roleId: role.id, assignedBy: currentUser.sub });
          }
        }
      });

      await db.insert(auditLogs).values({
        actorId: currentUser.sub,
        action: "user.role_assigned",
        entityType: "user",
        entityId: userId,
        newData: { roles: dto.roles },
      });
    }

    return this.getUserById(userId);
  }

  /**
   * POST /admin/users/:id/reset-password
   * Initiates an admin-forced password reset for the target user.
   *  1. Revokes all existing sessions + refresh tokens (tokenVersion bump).
   *  2. Sets mustChangePassword = true so the guard blocks their next login.
   *  3. Creates a password-reset token and sends the reset email.
   */
  async adminResetPassword(targetUserId: string, currentUser: JwtPayload) {
    const [targetUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!targetUser) throw new NotFoundException("User not found");

    await db.transaction(async (tx) => {
      // Bump tokenVersion — invalidates all outstanding JWTs and refresh tokens
      // for this user in a single step.
      await tx
        .update(users)
        .set({
          tokenVersion: (targetUser.tokenVersion ?? 0) + 1,
          mustChangePassword: true,
          updatedAt: new Date(),
        })
        .where(eq(users.id, targetUserId));

      // Revoke active refresh tokens and nuke all sessions.
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.userId, targetUserId), isNull(refreshTokens.revokedAt)));
      await tx.delete(sessions).where(eq(sessions.userId, targetUserId));
    });

    // Create a password-reset token and send the reset email.
    const token = await generateOpaqueToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const { passwordResets } = await import("@excelrx/database");
    await db.insert(passwordResets).values({
      userId: targetUserId,
      tokenLookupHash: token.lookupHash,
      tokenHash: token.argonHash,
      expiresAt,
    });

    if (this.emailService && typeof this.emailService.sendPasswordResetEmail === "function") {
      await this.emailService
        .sendPasswordResetEmail(targetUser.email, token.raw, targetUser.firstName || undefined)
        .catch(() => {});
    }

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.USER_PASSWORD_RESET,
      entityType: "user",
      entityId: targetUserId,
      newData: {
        triggeredBy: currentUser.sub,
        mustChangePassword: true,
      },
    });

    return { success: true, message: "Password reset email sent" };
  }

  async listOrders(params: {
    search?: string;
    status?: string;
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: string;
    sortOrder?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: (SQL | undefined)[] = [];
    if (params.status) {
      conditions.push(eq(orders.status, params.status));
    }
    if (params.userId) {
      conditions.push(eq(orders.userId, params.userId));
    }
    if (params.search) {
      conditions.push(
        or(
          ilike(orders.orderNumber, `%${params.search}%`),
        ),
      );
    }
    if (params.dateFrom) {
      conditions.push(gte(orders.createdAt, new Date(params.dateFrom)));
    }
    if (params.dateTo) {
      const endOfDay = new Date(params.dateTo + "T23:59:59.999Z");
      conditions.push(lte(orders.createdAt, endOfDay));
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(and(...conditions));

    const sortColumn = params.sortBy === "total" ? orders.total : orders.createdAt;
    const sortDir = params.sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn);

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
      .orderBy(sortDir)
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    return {
      items,
      total: Number(countResult?.count ?? 0),
    };
  }

  async exportOrdersCsv(params: {
    search?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const result = await this.listOrders({ ...params, limit: 10000 });
    const headers = ["Order Number", "Customer", "Email", "Status", "Total", "Currency", "Date"];
    const rows = result.items.map((o) => [
      o.orderNumber,
      `${o.userFirstName || ""} ${o.userLastName || ""}`.trim() || "Unknown",
      o.userEmail || "",
      o.status,
      o.total,
      o.currency || "GBP",
      new Date(o.createdAt).toISOString(),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    return csv;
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

    let orderRefunds: any[] = [];
    if (payment) {
      orderRefunds = await db
        .select()
        .from(refunds)
        .where(eq(refunds.paymentId, payment.id))
        .orderBy(desc(refunds.createdAt));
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

    return {
      ...order,
      items,
      history,
      payment: payment || null,
      invoice: invoice || null,
      refund: orderRefunds[0] || null,
      refunds: orderRefunds,
      user: user || null,
    };
  }

  async listConsultations(params: {
    search?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: (SQL | undefined)[] = [];
    if (params.status) {
      conditions.push(eq(consultations.status, params.status));
    }
    if (params.search) {
      conditions.push(
        or(ilike(consultations.clinicalNotes, `%${params.search}%`)),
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

  async getConsultationDetail(consultationId: string, currentUser?: JwtPayload) {
    const [consultation] = await db
      .select({
        id: consultations.id,
        patientId: consultations.patientId,
        doctorId: consultations.doctorId,
        treatmentId: consultations.treatmentId,
        status: consultations.status,
        clinicalNotes: consultations.clinicalNotes,
        rejectionReason: consultations.rejectionReason,
        createdAt: consultations.createdAt,
        reviewedAt: consultations.reviewedAt,
        patientEmail: users.email,
        patientFirstName: users.firstName,
        patientLastName: users.lastName,
        treatmentName: treatments.name,
      })
      .from(consultations)
      .leftJoin(users, eq(consultations.patientId, users.id))
      .leftJoin(treatments, eq(consultations.treatmentId, treatments.id))
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) throw new NotFoundException("Consultation not found");

    const responses = await db
      .select({
        questionId: questionnaireResponses.questionId,
        answerValue: questionnaireResponses.answerValue,
        isFlagged: questionnaireResponses.isFlagged,
      })
      .from(questionnaireResponses)
      .where(eq(questionnaireResponses.consultationId, consultationId));

    const questionIds = responses.map((r) => r.questionId);
    const questions = questionIds.length > 0
      ? await db.select({
          id: questionnaireQuestions.id,
          questionText: questionnaireQuestions.questionText,
          type: questionnaireQuestions.type,
          options: questionnaireQuestions.options,
          orderIndex: questionnaireQuestions.orderIndex,
          flagRules: questionnaireQuestions.flagRules,
        })
          .from(questionnaireQuestions)
          .where(inArray(questionnaireQuestions.id, questionIds))
      : [];
    const questionMap = new Map(questions.map((q) => [q.id, q]));

    const answers = responses.map((r) => {
      const q = questionMap.get(r.questionId);
      
      // Determine if a specific flag rule was triggered
      let triggeredRule: { action: string; message?: string } | null = null;
      if (q?.flagRules) {
        let rulesList: any[] = [];
        if (Array.isArray(q.flagRules)) rulesList = q.flagRules;
        else if (typeof q.flagRules === "object" && Array.isArray((q.flagRules as any).rules)) rulesList = (q.flagRules as any).rules;

        const valStr = String(r.answerValue ?? "").trim().toLowerCase();
        for (const rule of rulesList) {
          if (!rule || !rule.action) continue;
          const ruleValStr = String(rule.value ?? "").trim().toLowerCase();
          const match =
            valStr === ruleValStr ||
            (ruleValStr === "yes" && (valStr === "true" || valStr === "yes")) ||
            (ruleValStr === "no" && (valStr === "false" || valStr === "no")) ||
            (Array.isArray(r.answerValue) && r.answerValue.some((v) => String(v).toLowerCase() === ruleValStr));
          if (match) {
            triggeredRule = { action: rule.action, message: rule.message };
            break;
          }
        }
      }

      return {
        questionId: r.questionId,
        question: q?.questionText || "Unknown question",
        type: q?.type || "single_choice",
        answer: formatQuestionnaireAnswer(q ?? {}, r.answerValue),
        rawValue: r.answerValue,
        isFlagged: r.isFlagged || Boolean(triggeredRule),
        flagAction: triggeredRule?.action || (r.isFlagged ? "flag" : null),
        flagMessage: triggeredRule?.message || null,
        orderIndex: q?.orderIndex ?? 0,
      };
    });

    answers.sort((a, b) => a.orderIndex - b.orderIndex);

    let doctorInfo: { id: string; firstName: string | null; lastName: string | null } | null = null;
    if (consultation.doctorId) {
      const [doc] = await db
        .select({ id: doctors.id, firstName: users.firstName, lastName: users.lastName })
        .from(doctors)
        .leftJoin(users, eq(doctors.userId, users.id))
        .where(eq(doctors.id, consultation.doctorId))
        .limit(1);
      if (doc) doctorInfo = { id: doc.id, firstName: doc.firstName, lastName: doc.lastName };
    }

    const canReadMedical =
      currentUser?.permissions?.includes("medical:read") ||
      currentUser?.roles?.includes("SuperAdmin") ||
      currentUser?.roles?.includes("Doctor");

    let patientHistory = null;
    if (canReadMedical) {
      const [history] = await db
        .select()
        .from(medicalHistory)
        .where(eq(medicalHistory.userId, consultation.patientId))
        .limit(1);
      patientHistory = history;
    }

    return {
      id: consultation.id,
      status: consultation.status,
      clinicalNotes: consultation.clinicalNotes,
      rejectionReason: consultation.rejectionReason,
      createdAt: consultation.createdAt,
      reviewedAt: consultation.reviewedAt,
      patientEmail: consultation.patientEmail,
      patientFirstName: consultation.patientFirstName,
      patientLastName: consultation.patientLastName,
      treatmentName: consultation.treatmentName,
      doctor: doctorInfo,
      answers,
      medicalHistory: patientHistory
        ? {
            conditions: patientHistory.conditions || [],
            allergies: patientHistory.allergies || [],
            currentMedications: patientHistory.currentMedications || [],
          }
        : null,
    };
  }

  async listProducts(params: { search?: string; status?: string; limit?: number; offset?: number }) {
    const conditions: (SQL | undefined)[] = [isNull(products.deletedAt)];
    if (params.status) conditions.push(eq(products.status, params.status));
    if (params.search) {
      conditions.push(
        or(ilike(products.name, `%${params.search}%`), ilike(products.slug, `%${params.search}%`)),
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

  async getProductById(productId: string) {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    if (!product) throw new NotFoundException("Product not found");

    const variants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId));

    const images = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .orderBy(asc(productImages.orderIndex));

    return { ...product, variants, images };
  }

  async createProduct(dto: adminDto.CreateProductDto, currentUser: JwtPayload) {
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, dto.slug))
      .limit(1);
    if (existing) throw new BadRequestException("Product slug already exists");

    // Derive isPrescriptionOnly from classification when the caller passes classification.
    // POM = prescription only; P (pharmacy) and GSL (general sale) are OTC.
    const classification = (dto.classification ?? "POM").toUpperCase();
    const isPrescriptionOnly = dto.isPrescriptionOnly ?? (classification === "POM");

    const [product] = await db
      .insert(products)
      .values({
        name: dto.name,
        slug: dto.slug,
        description: dto.description || null,
        classification,
        isPrescriptionOnly,
        categoryId: dto.categoryId || null,
        status: dto.status || "draft",
      })
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_PRODUCT_CREATED,
      entityType: "product",
      entityId: product!.id,
      newData: product! as unknown as Record<string, unknown>,
    });

    return product;
  }

  async updateProduct(productId: string, dto: adminDto.UpdateProductDto, currentUser: JwtPayload) {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    if (!product) throw new NotFoundException("Product not found");

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.isPrescriptionOnly !== undefined) updateData.isPrescriptionOnly = dto.isPrescriptionOnly;
    if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.metadata !== undefined) updateData.metadata = typeof dto.metadata === "object" ? JSON.stringify(dto.metadata) : dto.metadata;

    const [updated] = await db
      .update(products)
      .set(updateData)
      .where(eq(products.id, productId))
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_PRODUCT_UPDATED,
      entityType: "product",
      entityId: updated!.id,
      newData: updated! as unknown as Record<string, unknown>,
    });

    const variants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId));

    return { ...updated, variants };
  }

  async deleteProduct(productId: string, currentUser: JwtPayload) {
    await db
      .update(products)
      .set({ status: "archived", deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(products.id, productId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_PRODUCT_DELETED,
      entityType: "product",
      entityId: productId,
    });

    return { message: "Product archived" };
  }

  async createVariant(productId: string, dto: adminDto.CreateVariantDto, currentUser: JwtPayload) {
    // Auto-generate SKU from product slug + strength + pack size when not provided.
    // e.g. "sildenafil" + "50mg" + "4 tablets" → "sildenafil-50mg-4-tablets"
    let sku = dto.sku?.trim();
    if (!sku) {
      const [product] = await db
        .select({ slug: products.slug })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      const slugify = (s: string) =>
        s
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");

      const parts = [product?.slug || productId];
      if (dto.strength) parts.push(slugify(dto.strength));
      if (dto.packSize) parts.push(slugify(dto.packSize));
      const baseSku = parts.join("-");

      // Ensure uniqueness by appending a short random suffix when needed.
      sku = baseSku;
      const [conflict] = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.sku, sku))
        .limit(1);
      if (conflict) {
        sku = `${baseSku}-${Math.random().toString(36).slice(2, 7)}`;
      }
    } else {
      // Explicit SKU provided — still check uniqueness.
      const [existing] = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.sku, sku))
        .limit(1);
      if (existing) throw new BadRequestException("SKU already exists");
    }

    const [variant] = await db
      .insert(productVariants)
      .values({
        productId,
        sku,
        strength: dto.strength || null,
        packSize: dto.packSize || null,
        price: dto.price.toFixed(2),
        status: dto.status || "active",
      })
      .returning();

    await db
      .insert(inventory)
      .values({ variantId: variant!.id, quantity: 0, lowStockThreshold: 10 })
      .onConflictDoNothing();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_VARIANT_CREATED,
      entityType: "variant",
      entityId: variant!.id,
      newData: variant! as unknown as Record<string, unknown>,
    });

    return variant;
  }

  async updateVariant(variantId: string, dto: adminDto.UpdateVariantDto, currentUser: JwtPayload) {
    const [variant] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
      .limit(1);
    if (!variant) throw new NotFoundException("Variant not found");

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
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

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_VARIANT_UPDATED,
      entityType: "variant",
      entityId: updated!.id,
      newData: updated! as unknown as Record<string, unknown>,
    });

    return updated;
  }

  async deleteVariant(variantId: string, currentUser: JwtPayload) {
    const [orderItem] = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .where(eq(orderItems.variantId, variantId))
      .limit(1);
    if (orderItem) {
      throw new BadRequestException("Cannot delete variant because it is referenced by existing orders");
    }

    const [inv] = await db.select().from(inventory).where(eq(inventory.variantId, variantId)).limit(1);
    if (inv) await db.delete(inventory).where(eq(inventory.variantId, variantId));
    await db.delete(productVariants).where(eq(productVariants.id, variantId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_VARIANT_DELETED,
      entityType: "variant",
      entityId: variantId,
    });

    return { message: "Variant deleted" };
  }

  async listCategories() {
    const cats = await db.select().from(categories).orderBy(asc(categories.orderIndex), asc(categories.name));
    const counts = await db
      .select({ categoryId: products.categoryId, count: count() })
      .from(products)
      .where(isNull(products.deletedAt))
      .groupBy(products.categoryId);

    const countMap = new Map<string, number>();
    for (const c of counts) {
      if (c.categoryId) countMap.set(c.categoryId, Number(c.count));
    }

    return cats.map((cat) => ({
      ...cat,
      productCount: countMap.get(cat.id) || 0,
    }));
  }

  async createCategory(dto: adminDto.CreateCategoryDto, currentUser: JwtPayload) {
    const [category] = await db
      .insert(categories)
      .values({
        name: dto.name,
        slug: dto.slug,
        parentId: dto.parentId || null,
        orderIndex: dto.orderIndex ?? 0,
      })
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_CATEGORY_CREATED,
      entityType: "category",
      entityId: category!.id,
      newData: category! as unknown as Record<string, unknown>,
    });

    return category;
  }

  async updateCategory(categoryId: string, dto: adminDto.UpdateCategoryDto, currentUser: JwtPayload) {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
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

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_CATEGORY_UPDATED,
      entityType: "category",
      entityId: updated!.id,
      newData: updated! as unknown as Record<string, unknown>,
    });

    return updated;
  }

  async deleteCategory(categoryId: string, currentUser: JwtPayload) {
    const [linkedProduct] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.categoryId, categoryId), isNull(products.deletedAt)))
      .limit(1);
    if (linkedProduct) {
      throw new BadRequestException("Cannot delete category while it still has products");
    }

    const [childCategory] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.parentId, categoryId))
      .limit(1);
    if (childCategory) {
      throw new BadRequestException("Cannot delete category while it still has child categories");
    }

    const [linkedTreatment] = await db
      .select({ id: treatments.id })
      .from(treatments)
      .where(eq(treatments.categoryId, categoryId))
      .limit(1);
    if (linkedTreatment) {
      throw new BadRequestException("Cannot delete category while it still has treatments");
    }

    await db.delete(categories).where(eq(categories.id, categoryId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_CATEGORY_DELETED,
      entityType: "category",
      entityId: categoryId,
    });

    return { message: "Category deleted" };
  }

  async listTreatments() {
    const treatmentList = await db.select().from(treatments).orderBy(asc(treatments.name));
    const treatmentIds = treatmentList.map((t) => t.id);

    const productLinks = treatmentIds.length > 0
      ? await db
          .select({ treatmentId: treatmentProducts.treatmentId, productId: treatmentProducts.productId, productName: products.name })
          .from(treatmentProducts)
          .leftJoin(products, eq(treatmentProducts.productId, products.id))
          .where(inArray(treatmentProducts.treatmentId, treatmentIds))
      : [];

    const productsByTreatment: Record<string, { id: string; name: string | null }[]> = {};
    for (const link of productLinks) {
      const arr = (productsByTreatment[link.treatmentId] ??= []);
      arr.push({ id: link.productId, name: link.productName });
    }

    const linkedQuestionnaires = treatmentIds.length > 0
      ? await db
          .select({
            treatmentId: questionnaireTemplates.treatmentId,
            questionnaireId: questionnaireTemplates.id,
            title: questionnaireTemplates.title,
            version: questionnaireTemplates.version,
          })
          .from(questionnaireTemplates)
          .where(inArray(questionnaireTemplates.treatmentId, treatmentIds))
      : [];
    const questionnaireByTreatment = new Map(
      linkedQuestionnaires.map((q) => [q.treatmentId, q]),
    );

    return treatmentList.map((t) => ({
      ...t,
      productIds: (productsByTreatment[t.id] || []).map((p) => p.id),
      productNames: (productsByTreatment[t.id] || []).map((p) => p.name || p.id),
      questionnaireId: questionnaireByTreatment.get(t.id)?.questionnaireId ?? null,
      questionnaireName: questionnaireByTreatment.get(t.id)?.title ?? null,
      questionnaireVersion: questionnaireByTreatment.get(t.id)?.version ?? null,
    }));
  }

  async createTreatment(dto: adminDto.CreateTreatmentDto, currentUser: JwtPayload) {
    const { productIds, questionnaireId, ...treatmentData } = dto;
    const [treatment] = await db
      .insert(treatments)
      .values({
        name: treatmentData.name,
        slug: treatmentData.slug,
        description: treatmentData.description || null,
        categoryId: treatmentData.categoryId || null,
        status: treatmentData.status || "active",
      })
      .returning();

    if (productIds && productIds.length > 0) {
      await db.insert(treatmentProducts).values(
        productIds.map((productId) => ({ treatmentId: treatment!.id, productId })),
      );
    }

    if (questionnaireId) {
      await db
        .update(questionnaireTemplates)
        .set({ treatmentId: null, updatedAt: new Date() })
        .where(eq(questionnaireTemplates.treatmentId, treatment!.id));
      await db
        .update(questionnaireTemplates)
        .set({ treatmentId: treatment!.id, updatedAt: new Date() })
        .where(eq(questionnaireTemplates.id, questionnaireId));
    }

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_TREATMENT_CREATED,
      entityType: "treatment",
      entityId: treatment!.id,
      newData: treatment! as unknown as Record<string, unknown>,
    });

    return treatment;
  }

  async updateTreatment(treatmentId: string, dto: adminDto.UpdateTreatmentDto, currentUser: JwtPayload) {
    const { productIds, questionnaireId, ...restDto } = dto;
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (restDto.name !== undefined) updateData.name = restDto.name;
    if (restDto.slug !== undefined) updateData.slug = restDto.slug;
    if (restDto.description !== undefined) updateData.description = restDto.description;
    if (restDto.categoryId !== undefined) updateData.categoryId = restDto.categoryId;
    if (restDto.status !== undefined) updateData.status = restDto.status;

    const [updated] = await db
      .update(treatments)
      .set(updateData)
      .where(eq(treatments.id, treatmentId))
      .returning();
    if (!updated) throw new NotFoundException("Treatment not found");

    if (productIds !== undefined) {
      await db.delete(treatmentProducts).where(eq(treatmentProducts.treatmentId, treatmentId));
      if (productIds.length > 0) {
        await db.insert(treatmentProducts).values(
          productIds.map((productId) => ({ treatmentId, productId })),
        );
      }
    }

    if (questionnaireId !== undefined) {
      await db
        .update(questionnaireTemplates)
        .set({ treatmentId: null, updatedAt: new Date() })
        .where(eq(questionnaireTemplates.treatmentId, treatmentId));
      if (questionnaireId) {
        await db
          .update(questionnaireTemplates)
          .set({ treatmentId, updatedAt: new Date() })
          .where(eq(questionnaireTemplates.id, questionnaireId));
      }
    }

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_TREATMENT_UPDATED,
      entityType: "treatment",
      entityId: updated!.id,
      newData: updated! as unknown as Record<string, unknown>,
    });

    return updated;
  }

  async deleteTreatment(treatmentId: string, currentUser: JwtPayload) {
    await db.update(treatments).set({ status: "archived", updatedAt: new Date() }).where(eq(treatments.id, treatmentId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_TREATMENT_DELETED,
      entityType: "treatment",
      entityId: treatmentId,
    });

    return { message: "Treatment archived" };
  }

  async listAuditLogs(params: { limit?: number; offset?: number; search?: string }) {
    const conditions: (SQL | undefined)[] = [];
    if (params.search) {
      conditions.push(
        or(
          ilike(auditLogs.action, `%${params.search}%`),
          ilike(auditLogs.entityType, `%${params.search}%`),
        ),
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

  async updateFeatureFlag(flagId: string, dto: adminDto.UpdateFeatureFlagDto, currentUser: JwtPayload) {
    const [flag] = await db
      .select()
      .from(featureFlags)
      .where(eq(featureFlags.id, flagId))
      .limit(1);
    if (!flag) throw new NotFoundException("Feature flag not found");

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (dto.enabled !== undefined) updateData.enabled = dto.enabled;
    if (dto.description !== undefined) updateData.description = dto.description;

    const [updated] = await db
      .update(featureFlags)
      .set(updateData)
      .where(eq(featureFlags.id, flagId))
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_FEATURE_FLAG_UPDATED,
      entityType: "feature_flag",
      entityId: updated!.id,
      newData: updated! as unknown as Record<string, unknown>,
    });

    return updated;
  }

  async createFeatureFlag(dto: adminDto.CreateFeatureFlagDto, currentUser: JwtPayload) {
    const [existing] = await db
      .select({ id: featureFlags.id })
      .from(featureFlags)
      .where(eq(featureFlags.key, dto.key))
      .limit(1);
    if (existing) throw new BadRequestException("Feature flag key already exists");

    const [flag] = await db
      .insert(featureFlags)
      .values({ key: dto.key, enabled: dto.enabled ?? false, description: dto.description ?? null })
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_FEATURE_FLAG_UPDATED,
      entityType: "feature_flag",
      entityId: flag!.id,
      newData: flag! as unknown as Record<string, unknown>,
    });

    return flag;
  }

  async deleteFeatureFlag(flagId: string, currentUser: JwtPayload) {
    const [flag] = await db
      .select({ id: featureFlags.id })
      .from(featureFlags)
      .where(eq(featureFlags.id, flagId))
      .limit(1);
    if (!flag) throw new NotFoundException("Feature flag not found");

    await db.delete(featureFlags).where(eq(featureFlags.id, flagId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_FEATURE_FLAG_UPDATED,
      entityType: "feature_flag",
      entityId: flagId,
    });

    return { message: "Feature flag deleted" };
  }

  async listWaitlist(params: { limit?: number; offset?: number; status?: string }) {
    const conditions: (SQL | undefined)[] = [];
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

    const escape = (val: string) => {
      if (!val) return '""';
      const safe = val.replace(/"/g, '""');
      return `"${safe}"`;
    };

    const header = "Email,Status,IP Address,Verified At,Created At";
    const rows = items.map((i) =>
      [escape(i.email), escape(i.status), escape(i.ipAddress || ""), escape(i.verifiedAt?.toISOString() || ""), escape(i.createdAt?.toISOString() || "")].join(","),
    );
    return [header, ...rows].join("\n");
  }

  async listSupportTickets(params: { limit?: number; offset?: number; status?: string; priority?: string }) {
    const conditions: (SQL | undefined)[] = [];
    if (params.status) conditions.push(eq(supportTickets.status, params.status));
    if (params.priority) conditions.push(eq(supportTickets.priority, params.priority));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(supportTickets)
      .where(whereClause);

    const items = await db
      .select({
        id: supportTickets.id,
        userId: supportTickets.userId,
        subject: supportTickets.subject,
        message: supportTickets.message,
        status: supportTickets.status,
        priority: supportTickets.priority,
        createdAt: supportTickets.createdAt,
        updatedAt: supportTickets.updatedAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(supportTickets)
      .leftJoin(users, eq(supportTickets.userId, users.id))
      .where(whereClause)
      .orderBy(desc(supportTickets.createdAt))
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    return { items, total: Number(countResult?.count ?? 0) };
  }

  async getSupportTicket(ticketId: string) {
    const [ticket] = await db
      .select({
        id: supportTickets.id,
        userId: supportTickets.userId,
        subject: supportTickets.subject,
        message: supportTickets.message,
        status: supportTickets.status,
        priority: supportTickets.priority,
        createdAt: supportTickets.createdAt,
        updatedAt: supportTickets.updatedAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(supportTickets)
      .leftJoin(users, eq(supportTickets.userId, users.id))
      .where(eq(supportTickets.id, ticketId))
      .limit(1);

    if (!ticket) throw new NotFoundException("Support ticket not found");

    const replies = await db
      .select()
      .from(supportTicketReplies)
      .where(eq(supportTicketReplies.ticketId, ticketId))
      .orderBy(desc(supportTicketReplies.createdAt));

    return { ...ticket, replies };
  }

  async updateSupportTicket(ticketId: string, dto: adminDto.UpdateSupportTicketDto, currentUser: JwtPayload) {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (dto.status) updateData.status = dto.status;
    if (dto.priority) updateData.priority = dto.priority;

    const [updated] = await db
      .update(supportTickets)
      .set(updateData)
      .where(eq(supportTickets.id, ticketId))
      .returning();

    if (!updated) throw new NotFoundException("Support ticket not found");

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_SUPPORT_TICKET_UPDATED,
      entityType: "support_ticket",
      entityId: ticketId,
      newData: updateData,
    });

    return updated;
  }

  async addTicketReply(ticketId: string, adminUserId: string, message: string) {
    const [ticket] = await db
      .select({ id: supportTickets.id, userId: supportTickets.userId })
      .from(supportTickets)
      .where(eq(supportTickets.id, ticketId))
      .limit(1);

    if (!ticket) throw new NotFoundException("Support ticket not found");

    const [reply] = await db
      .insert(supportTicketReplies)
      .values({ ticketId, userId: adminUserId, message, isAdmin: true })
      .returning();

    return reply;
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

  // Settings management for configurable values (e.g., VAT rate)
  async getSettings() {
    const items = await db.select().from(settings).orderBy(asc(settings.key));
    return items;
  }

  async getSetting(key: string) {
    const [item] = await db
      .select()
      .from(settings)
      .where(eq(settings.key, key))
      .limit(1);
    return item || null;
  }

  async upsertSetting(key: string, value: unknown, currentUser: JwtPayload) {
    const [existing] = await db
      .select({ id: settings.id })
      .from(settings)
      .where(eq(settings.key, key))
      .limit(1);

    let result;
    if (existing) {
      const [updated] = await db
        .update(settings)
        .set({ value: JSON.stringify(value), updatedAt: new Date() })
        .where(eq(settings.key, key))
        .returning();
      result = updated;
    } else {
      const [inserted] = await db
        .insert(settings)
        .values({ key, value: JSON.stringify(value) })
        .returning();
      result = inserted;
    }

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_SETTING_UPDATED,
      entityType: "setting",
      entityId: result!.id,
      newData: result! as unknown as Record<string, unknown>,
    });

    return result;
  }









  async listBlogPosts(params: { limit?: number; offset?: number; status?: string }) {
    const conditions: (SQL | undefined)[] = [];
    if (params.status) conditions.push(eq(blogPosts.status, params.status));
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(blogPosts).where(and(...conditions));
    const items = await db
      .select({
        id: blogPosts.id,
        title: blogPosts.title,
        slug: blogPosts.slug,
        excerpt: blogPosts.excerpt,
        status: blogPosts.status,
        publishedAt: blogPosts.publishedAt,
        readingTimeMinutes: blogPosts.readingTimeMinutes,
        createdAt: blogPosts.createdAt,
        authorEmail: users.email,
        categoryName: blogCategories.name,
      })
      .from(blogPosts)
      .leftJoin(users, eq(blogPosts.authorId, users.id))
      .leftJoin(blogCategories, eq(blogPosts.categoryId, blogCategories.id))
      .where(and(...conditions))
      .orderBy(desc(blogPosts.createdAt))
      .limit(params.limit || 20)
      .offset(params.offset || 0);
    return { items, total: Number(countResult?.count ?? 0) };
  }

  async getBlogPost(postId: string) {
    const [post] = await db.select().from(blogPosts).where(eq(blogPosts.id, postId)).limit(1);
    if (!post) throw new NotFoundException("Blog post not found");
    const tags = await db
      .select({ id: blogTags.id, name: blogTags.name, slug: blogTags.slug })
      .from(blogPostTags)
      .innerJoin(blogTags, eq(blogPostTags.tagId, blogTags.id))
      .where(eq(blogPostTags.postId, postId));
    return { ...post, tags };
  }

  private computeReadingTime(content?: unknown): number | null {
    if (!content) return null;
    let text = "";
    if (typeof content === "string") {
      text = content;
    } else if (typeof content === "object") {
      const c = content as Record<string, unknown>;
      if (typeof c.body === "string") text = c.body;
      else if (typeof c.html === "string") text = c.html;
      else text = JSON.stringify(c);
    }
    const plain = text
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`[^`]*`/g, " ")
      .replace(/<\/?[^>]+>/g, " ")
      .replace(/[#>*_~`-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    if (words === 0) return null;
    return Math.max(1, Math.round(words / 200));
  }

  async createBlogPost(dto: adminDto.CreateBlogPostDto, currentUser: JwtPayload) {
    const isPublished = dto.status === "published";
    const [post] = await db
      .insert(blogPosts)
      .values({
        title: dto.title,
        slug: dto.slug,
        content: dto.content || {},
        excerpt: dto.excerpt || null,
        categoryId: dto.categoryId || null,
        status: dto.status || "draft",
        publishedAt: isPublished ? new Date() : null,
        readingTimeMinutes: dto.readingTimeMinutes ?? this.computeReadingTime(dto.content),
        authorId: currentUser.sub,
      })
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_BLOG_POST_CREATED,
      entityType: "blog_post",
      entityId: post!.id,
      newData: post! as unknown as Record<string, unknown>,
    });

    return post;
  }

  async updateBlogPost(postId: string, dto: adminDto.UpdateBlogPostDto, currentUser: JwtPayload) {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.slug !== undefined) updateData.slug = dto.slug;
    if (dto.content !== undefined) updateData.content = dto.content;
    if (dto.excerpt !== undefined) updateData.excerpt = dto.excerpt;
    if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.status === "published") updateData.publishedAt = new Date();
    if (dto.readingTimeMinutes !== undefined) updateData.readingTimeMinutes = dto.readingTimeMinutes;
    else if (dto.content !== undefined) updateData.readingTimeMinutes = this.computeReadingTime(dto.content);
    if (dto.metadata !== undefined) updateData.metadata = dto.metadata;
    const [updated] = await db.update(blogPosts).set(updateData).where(eq(blogPosts.id, postId)).returning();
    if (!updated) throw new NotFoundException("Blog post not found");

    if (Array.isArray(dto.tags)) {
      await db.delete(blogPostTags).where(eq(blogPostTags.postId, postId));
      for (const tagName of dto.tags) {
        if (!tagName || typeof tagName !== "string") continue;
        const slug = tagName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const [tag] = await db
          .insert(blogTags)
          .values({ name: tagName, slug })
          .onConflictDoUpdate({ target: blogTags.slug, set: { name: tagName } })
          .returning();
        if (tag) {
          await db.insert(blogPostTags).values({ postId, tagId: tag.id }).onConflictDoNothing();
        }
      }
    }

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_BLOG_POST_UPDATED,
      entityType: "blog_post",
      entityId: postId,
      newData: updated as unknown as Record<string, unknown>,
    });

    return this.getBlogPost(postId);
  }

  async deleteBlogPost(postId: string, currentUser: JwtPayload) {
    await db.delete(seoMetadata).where(and(eq(seoMetadata.entityType, "blog_post"), eq(seoMetadata.entityId, postId)));
    await db.delete(blogPostTags).where(eq(blogPostTags.postId, postId));
    await db.delete(blogPosts).where(eq(blogPosts.id, postId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_BLOG_POST_DELETED,
      entityType: "blog_post",
      entityId: postId,
    });

    return { message: "Blog post deleted" };
  }

  async listBlogCategories() {
    return db.select().from(blogCategories).orderBy(asc(blogCategories.name));
  }

  async createBlogCategory(dto: { name: string; slug: string }, currentUser: JwtPayload) {
    const [cat] = await db.insert(blogCategories).values(dto).returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_BLOG_POST_CREATED,
      entityType: "blog_category",
      entityId: cat!.id,
      newData: cat! as unknown as Record<string, unknown>,
    });

    return cat;
  }



  async listQuestionnaires() {
    const templates = await db
      .select({
        id: questionnaireTemplates.id,
        title: questionnaireTemplates.title,
        version: questionnaireTemplates.version,
        isActive: questionnaireTemplates.isActive,
        createdAt: questionnaireTemplates.createdAt,
        updatedAt: questionnaireTemplates.updatedAt,
        treatmentName: treatments.name,
        treatmentSlug: treatments.slug,
      })
      .from(questionnaireTemplates)
      .leftJoin(treatments, eq(questionnaireTemplates.treatmentId, treatments.id))
      .orderBy(desc(questionnaireTemplates.updatedAt));

    const templateIds = templates.map((t) => t.id);
    if (templateIds.length === 0) return templates;

    const questions = await db
      .select({
        id: questionnaireQuestions.id,
        templateId: questionnaireQuestions.templateId,
        questionText: questionnaireQuestions.questionText,
        type: questionnaireQuestions.type,
        isRequired: questionnaireQuestions.isRequired,
        orderIndex: questionnaireQuestions.orderIndex,
      })
      .from(questionnaireQuestions)
      .where(inArray(questionnaireQuestions.templateId, templateIds))
      .orderBy(asc(questionnaireQuestions.orderIndex));

    const questionsByTemplate: Record<string, any[]> = {};
    for (const q of questions) {
      if (!questionsByTemplate[q.templateId]) questionsByTemplate[q.templateId] = [];
      questionsByTemplate[q.templateId]!.push(q);
    }

    return templates.map((t) => ({
      ...t,
      questionCount: (questionsByTemplate[t.id] || []).length,
      questions: questionsByTemplate[t.id] || [],
    }));
  }

  async getQuestionnaire(templateId: string) {
    const [template] = await db
      .select({
        id: questionnaireTemplates.id,
        title: questionnaireTemplates.title,
        version: questionnaireTemplates.version,
        isActive: questionnaireTemplates.isActive,
        treatmentId: questionnaireTemplates.treatmentId,
        createdAt: questionnaireTemplates.createdAt,
        updatedAt: questionnaireTemplates.updatedAt,
        treatmentName: treatments.name,
        treatmentSlug: treatments.slug,
      })
      .from(questionnaireTemplates)
      .leftJoin(treatments, eq(questionnaireTemplates.treatmentId, treatments.id))
      .where(eq(questionnaireTemplates.id, templateId))
      .limit(1);

    if (!template) throw new NotFoundException("Questionnaire not found");

    const questions = await db
      .select()
      .from(questionnaireQuestions)
      .where(eq(questionnaireQuestions.templateId, templateId))
      .orderBy(asc(questionnaireQuestions.orderIndex));

    return { ...template, questions };
  }

  async createQuestionnaire(dto: adminDto.CreateQuestionnaireDto, currentUser: JwtPayload) {
    const [existing] = await db
      .select({ id: questionnaireTemplates.id, version: questionnaireTemplates.version })
      .from(questionnaireTemplates)
      .where(eq(questionnaireTemplates.treatmentId, dto.treatmentId))
      .orderBy(desc(questionnaireTemplates.version))
      .limit(1);

    const version = existing ? existing.version + 1 : 1;

    if (existing) {
      await db
        .update(questionnaireTemplates)
        .set({ isActive: false })
        .where(eq(questionnaireTemplates.treatmentId, dto.treatmentId));
    }

    const [template] = await db
      .insert(questionnaireTemplates)
      .values({
        treatmentId: dto.treatmentId,
        title: dto.title,
        version,
        isActive: dto.isActive ?? true,
      })
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_QUESTIONNAIRE_CREATED,
      entityType: "questionnaire",
      entityId: template!.id,
      newData: template! as unknown as Record<string, unknown>,
    });

    return template;
  }

  async updateQuestionnaire(templateId: string, dto: adminDto.UpdateQuestionnaireDto, currentUser: JwtPayload) {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    const [updated] = await db
      .update(questionnaireTemplates)
      .set(updateData)
      .where(eq(questionnaireTemplates.id, templateId))
      .returning();

    if (!updated) throw new NotFoundException("Questionnaire not found");

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_QUESTIONNAIRE_UPDATED,
      entityType: "questionnaire",
      entityId: updated!.id,
      newData: updated! as unknown as Record<string, unknown>,
    });

    return updated;
  }

  async deleteQuestionnaire(templateId: string, currentUser: JwtPayload) {
    await db.delete(questionnaireQuestions).where(eq(questionnaireQuestions.templateId, templateId));
    await db.delete(questionnaireTemplates).where(eq(questionnaireTemplates.id, templateId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_QUESTIONNAIRE_DELETED,
      entityType: "questionnaire",
      entityId: templateId,
    });

    return { message: "Questionnaire deleted" };
  }

  async createQuestion(templateId: string, dto: adminDto.CreateQuestionDto, currentUser: JwtPayload) {
    const [maxOrder] = await db
      .select({ maxIndex: sql<number>`COALESCE(MAX(${questionnaireQuestions.orderIndex}), -1)` })
      .from(questionnaireQuestions)
      .where(eq(questionnaireQuestions.templateId, templateId));

    const [question] = await db
      .insert(questionnaireQuestions)
      .values({
        templateId,
        questionText: dto.questionText,
        type: dto.type || "single_choice",
        options: dto.options || null,
        isRequired: dto.isRequired ?? true,
        orderIndex: dto.orderIndex ?? (Number(maxOrder?.maxIndex ?? -1) + 1),
        flagRules: dto.flagRules || null,
      })
      .returning();

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_QUESTION_CREATED,
      entityType: "question",
      entityId: question!.id,
      newData: question! as unknown as Record<string, unknown>,
    });

    return question;
  }

  async updateQuestion(questionId: string, dto: adminDto.UpdateQuestionDto, currentUser: JwtPayload) {
    const updateData: Record<string, unknown> = {};
    if (dto.questionText !== undefined) updateData.questionText = dto.questionText;
    if (dto.type !== undefined) updateData.type = dto.type;
    if (dto.options !== undefined) updateData.options = dto.options;
    if (dto.isRequired !== undefined) updateData.isRequired = dto.isRequired;
    if (dto.orderIndex !== undefined) updateData.orderIndex = dto.orderIndex;
    if (dto.flagRules !== undefined) updateData.flagRules = dto.flagRules;

    const [updated] = await db
      .update(questionnaireQuestions)
      .set(updateData)
      .where(eq(questionnaireQuestions.id, questionId))
      .returning();

    if (!updated) throw new NotFoundException("Question not found");

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_QUESTION_UPDATED,
      entityType: "question",
      entityId: updated!.id,
      newData: updated! as unknown as Record<string, unknown>,
    });

    return updated;
  }

  async deleteQuestion(questionId: string, currentUser: JwtPayload) {
    await db.delete(questionnaireQuestions).where(eq(questionnaireQuestions.id, questionId));

    await this.auditService.log({
      actorId: currentUser.sub,
      action: AUDIT_ACTIONS.ADMIN_QUESTION_DELETED,
      entityType: "question",
      entityId: questionId,
    });

    return { message: "Question deleted" };
  }
}
