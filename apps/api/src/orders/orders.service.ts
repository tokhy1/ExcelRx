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
} from "@excelrx/database";
import { eq, desc, and } from "drizzle-orm";

const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ["awaiting_review", "cancelled"],
  awaiting_review: ["approved", "rejected"],
  approved: ["payment_pending"],
  payment_pending: ["paid", "cancelled"],
  paid: ["processing", "refunded"],
  processing: ["dispensed", "refunded"],
  dispensed: ["shipped"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
  rejected: [],
  refunded: [],
};

@Injectable()
export class OrdersService {
  async getOrders(userId: string, query?: { status?: string; limit?: number; offset?: number }) {
    const conditions: any[] = [eq(orders.userId, userId)];
    if (query?.status) {
      conditions.push(eq(orders.status, query.status));
    }

    const items = await db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt))
      .limit(query?.limit || 20)
      .offset(query?.offset || 0);

    return { items, total: items.length };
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

    const [refund] = await db
      .select()
      .from(refunds)
      .where(eq(refunds.paymentId, payment?.id || ""))
      .limit(1);

    let consultation = null;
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
    }

    return { ...order, items, history, payment: payment || null, refund: refund || null, consultation };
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

    const allowed = VALID_TRANSITIONS[order.status];
    if (!allowed || !allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition from "${order.status}" to "${dto.status}". Allowed: ${allowed?.join(", ") || "none"}`,
      );
    }

    await db
      .update(orders)
      .set({ status: dto.status, updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    await db.insert(orderStatusHistory).values({
      orderId,
      fromStatus: order.status,
      toStatus: dto.status,
      changedBy: dto.changedBy || null,
      note: dto.note || null,
    });

    return { message: `Order status updated to "${dto.status}"`, status: dto.status };
  }

  getValidTransitions(status: string): string[] {
    return VALID_TRANSITIONS[status] || [];
  }
}
