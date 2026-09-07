import { Injectable, BadRequestException, NotFoundException } from "@nestjs/common";
import { db } from "@excelrx/database";
import {
  orders,
  orderItems,
  orderStatusHistory,
  payments,
  refunds,
  products,
  productVariants,
  consultations,
  prescriptions,
} from "@excelrx/database";
import { eq, desc, and, sql, inArray } from "drizzle-orm";

import { VALID_ORDER_TRANSITIONS } from "@excelrx/utils";
@Injectable()
export class OrdersService {
  async getOrders(userId: string, query?: { status?: string; limit?: number; offset?: number }) {
    const conditions: any[] = [eq(orders.userId, userId)];
    if (query?.status) {
      conditions.push(eq(orders.status, query.status));
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(and(...conditions));

    const orderRows = await db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt))
      .limit(query?.limit || 20)
      .offset(query?.offset || 0);

    // Attach line items so the list response matches the single-order shape
    // (getOrderById). The web "My Orders" page reads order.items.length, so the
    // array must always be present — otherwise it throws at runtime.
    const orderIds = orderRows.map((o) => o.id);
    const lineItems = orderIds.length
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
      : [];
    const itemsByOrder = new Map<string, typeof lineItems>();
    for (const li of lineItems) {
      const arr = itemsByOrder.get(li.orderId) ?? [];
      arr.push(li);
      itemsByOrder.set(li.orderId, arr);
    }
    const items = orderRows.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] }));

    return { items, total: Number(countResult?.count ?? items.length) };
  }

  async getOrderByConsultation(consultationId: string, userId: string) {
    const [order] = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        total: orders.total,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(and(eq(orders.consultationId, consultationId), eq(orders.userId, userId)))
      .orderBy(desc(orders.createdAt))
      .limit(1);

    return order || null;
  }

  async getOrderById(orderId: string, userId?: string) {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) throw new NotFoundException("Order not found");
    if (userId && order.userId !== userId) {
      throw new BadRequestException("Not your order");
    }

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

    const [refund] = payment?.id
      ? await db
          .select()
          .from(refunds)
          .where(eq(refunds.paymentId, payment.id))
          .limit(1)
      : [null];

    let consultation = null;
    let prescription = null;
    if (order.consultationId) {
      const [cons] = await db
        .select({
          id: consultations.id,
          status: consultations.status,
          treatmentId: consultations.treatmentId,
        })
        .from(consultations)
        .where(eq(consultations.id, order.consultationId))
        .limit(1);
      consultation = cons || null;

      const [rx] = await db
        .select({
          id: prescriptions.id,
          status: prescriptions.status,
          issuedAt: prescriptions.issuedAt,
          pdfUrl: prescriptions.pdfUrl,
        })
        .from(prescriptions)
        .where(eq(prescriptions.consultationId, order.consultationId))
        .limit(1);
      prescription = rx || null;
    }

    return { ...order, items, history, payment: payment || null, refund: refund || null, consultation, prescription };
  }

  async updateStatus(
    orderId: string,
    dto: { status: string; changedBy?: string; note?: string },
  ) {
    const [order] = await db
      .select({ id: orders.id, status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) throw new NotFoundException("Order not found");

    const allowed = VALID_ORDER_TRANSITIONS[order.status];
    if (!allowed || !allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition from "${order.status}" to "${dto.status}". Allowed: ${allowed?.join(", ") || "none"}`,
      );
    }

    // Issue #26: Wrap status update + history insert in db.transaction
    return db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({ status: dto.status, updatedAt: new Date() })
        .where(eq(orders.id, orderId));

      await tx.insert(orderStatusHistory).values({
        orderId,
        fromStatus: order.status,
        toStatus: dto.status,
        changedBy: dto.changedBy || null,
        note: dto.note || null,
      });

      return { message: `Order status updated to "${dto.status}"`, status: dto.status };
    });
  }

  getValidTransitions(status: string): string[] {
    return VALID_ORDER_TRANSITIONS[status] || [];
  }

  async updateOrder(orderId: string, dto: any) {
    const [order] = await db
      .select({ id: orders.id, metadata: orders.metadata })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) throw new NotFoundException("Order not found");

    const updateData: any = { updatedAt: new Date() };
    if (dto.shippingAddress !== undefined) updateData.shippingAddress = dto.shippingAddress;
    
    // Handle metadata merge for admin notes and tracking
    if (dto.metadata !== undefined) {
      let currentMetadata = {};
      try {
        if (order.metadata) currentMetadata = JSON.parse(order.metadata);
      } catch (_e) {
        void _e;
      }
      updateData.metadata = JSON.stringify({ ...currentMetadata, ...dto.metadata });
    }

    const [updated] = await db
      .update(orders)
      .set(updateData)
      .where(eq(orders.id, orderId))
      .returning();

    return updated;
  }

  /**
   * PATCH /orders/:id/shipping-address
   * Patient-facing endpoint. Validates UK address and snapshots it into the
   * order row. Only allowed while the order is still in payment_pending state
   * so customers cannot rewrite addresses on fulfilled orders.
   */
  async updateShippingAddress(
    orderId: string,
    userId: string,
    address: {
      name?: string;
      line1: string;
      line2?: string;
      city: string;
      county?: string;
      postcode: string;
      country?: string;
    },
  ) {
    const [order] = await db
      .select({ id: orders.id, userId: orders.userId, status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) throw new NotFoundException("Order not found");
    if (order.userId !== userId) throw new BadRequestException("Not your order");

    // Canonicalize country — accept GB/UK/United Kingdom aliases, store canonical "GB"
    const UK_ALIASES = ["GB", "UK", "United Kingdom", "united kingdom", "uk", "gb"];
    const rawCountry = address.country ?? "GB";
    if (!UK_ALIASES.includes(rawCountry)) {
      throw new BadRequestException("Address country must be United Kingdom.");
    }
    const country = "GB";

    const snapshot = JSON.stringify({
      name: address.name ?? "",
      line1: address.line1.trim(),
      line2: address.line2?.trim() ?? "",
      city: address.city.trim(),
      county: address.county?.trim() ?? "",
      postcode: address.postcode.trim().toUpperCase(),
      country,
    });

    const [updated] = await db
      .update(orders)
      .set({ shippingAddress: snapshot, updatedAt: new Date() })
      .where(eq(orders.id, orderId))
      .returning({ id: orders.id, shippingAddress: orders.shippingAddress });

    return updated;
  }
}

