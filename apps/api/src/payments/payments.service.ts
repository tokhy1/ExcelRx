import { Injectable, BadRequestException, Logger } from "@nestjs/common";
import Stripe from "stripe";
import { db } from "@excelrx/database";
import {
  orders,
  orderItems,
  orderStatusHistory,
  payments,
  refunds,
  processedWebhooks,
  products,
  productVariants,
  coupons,
  couponUsage,
  consultations,
  treatmentProducts,
} from "@excelrx/database";
import { eq, and, gte, inArray } from "drizzle-orm";

const VAT_RATE_PRESCRIPTION = 0;
const VAT_RATE_OTC = 20;

@Injectable()
export class PaymentsService {
  private stripe: Stripe;
  private readonly logger = new Logger(PaymentsService.name);

  constructor() {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key || key === "sk_test_placeholder") {
      throw new Error("STRIPE_SECRET_KEY is not configured");
    }
    this.stripe = new Stripe(key, {
      typescript: true,
    });
  }

  async createPaymentIntent(dto: {
    userId: string;
    items?: Array<{ variantId: string; quantity: number }>;
    consultationId?: string;
    shippingAddress?: any;
    billingAddress?: any;
    couponCode?: string;
  }) {
    this.logger.log(`Creating payment intent for user ${dto.userId}, consultationId: ${dto.consultationId}, items: ${JSON.stringify(dto.items)}`);
    
    if (!dto.items || dto.items.length === 0) {
      if (dto.consultationId) {
        this.logger.log(`No items provided, resolving variant from consultation ${dto.consultationId}`);
        const variant = await this.resolveVariantFromConsultation(dto.consultationId);
        this.logger.log(`Resolved variant: ${variant.id} for product ${variant.productId}`);
        dto.items = [{ variantId: variant.id, quantity: 1 }];
      } else {
        throw new BadRequestException("No items provided");
      }
    }

    const variantIds = dto.items.map((i) => i.variantId);
    const variantRecords = await db
      .select({
        id: productVariants.id,
        price: productVariants.price,
        sku: productVariants.sku,
        strength: productVariants.strength,
        packSize: productVariants.packSize,
        productId: productVariants.productId,
        productName: products.name,
        isPrescriptionOnly: products.isPrescriptionOnly,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(inArray(productVariants.id, variantIds));

    if (variantRecords.length !== dto.items.length) {
      for (const item of dto.items) {
        if (!variantRecords.find((v) => v.id === item.variantId)) {
          throw new BadRequestException(`Variant ${item.variantId} not found`);
        }
      }
    }

    const lineItems = dto.items.map((item) => {
      const variant = variantRecords.find((v) => v.id === item.variantId)!;
      const unitPrice = Number(variant.price);
      const totalPrice = unitPrice * item.quantity;
      const vatRate = variant.isPrescriptionOnly ? VAT_RATE_PRESCRIPTION : VAT_RATE_OTC;
      return {
        variantId: variant.id,
        productName: variant.productName!,
        variantName: variant.strength
          ? `${variant.strength} — ${variant.packSize || ""}`
          : variant.packSize || variant.sku,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
        vatRate,
        isPrescriptionOnly: variant.isPrescriptionOnly,
      };
    });

    const subtotal = lineItems.reduce((sum, li) => sum + li.totalPrice, 0);

    let discountTotal = 0;
    if (dto.couponCode) {
      discountTotal = await this.calculateDiscount(dto.couponCode, subtotal, dto.userId);
    }

    const shippingFee = subtotal >= 40 ? 0 : 4.99;
    const vatTotal = lineItems.reduce(
      (sum, li) => sum + li.totalPrice * (li.vatRate / 100),
      0,
    );
    const total = Math.round((subtotal - discountTotal + shippingFee) * 100) / 100;

    const finalAmount = Math.round(total * 100);
    if (finalAmount < 30) {
      throw new BadRequestException("Minimum payment amount is £0.30");
    }

    const orderNumber = `EXL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const [order] = await db
      .insert(orders)
      .values({
        orderNumber,
        userId: dto.userId,
        consultationId: dto.consultationId || null,
        status: "payment_pending",
        subtotal: subtotal.toFixed(2),
        shippingFee: shippingFee.toFixed(2),
        discountTotal: discountTotal.toFixed(2),
        vatTotal: vatTotal.toFixed(2),
        total: total.toFixed(2),
        currency: "GBP",
        shippingAddress: dto.shippingAddress ? JSON.stringify(dto.shippingAddress) : null,
        billingAddress: dto.billingAddress ? JSON.stringify(dto.billingAddress) : null,
      })
      .returning();

    if (!order) throw new Error("Failed to create order");

    await db.insert(orderItems).values(
      lineItems.map((li) => ({
        orderId: order.id,
        variantId: li.variantId,
        productName: li.productName,
        variantName: li.variantName,
        quantity: li.quantity,
        unitPrice: li.unitPrice.toFixed(2),
        totalPrice: li.totalPrice.toFixed(2),
        isPrescriptionOnly: li.isPrescriptionOnly ? 1 : 0,
        vatRate: li.vatRate.toFixed(2),
      })),
    );

    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: finalAmount,
      currency: "gbp",
      metadata: {
        orderId: order.id,
        orderNumber,
        userId: dto.userId,
      },
      description: `ExcelRx Order #${orderNumber}`,
      shipping: dto.shippingAddress
        ? {
            name: dto.shippingAddress.name || dto.shippingAddress.line1 || "",
            address: {
              line1: dto.shippingAddress.line1 || "",
              line2: dto.shippingAddress.line2 || "",
              city: dto.shippingAddress.city || "",
              postal_code: dto.shippingAddress.postcode || "",
              country: dto.shippingAddress.country || "GB",
            },
          }
        : undefined,
    });

    this.logger.log(`Stripe payment intent created: ${paymentIntent.id}, status: ${paymentIntent.status}, client_secret: ${paymentIntent.client_secret ? 'present' : 'MISSING'}`);

    await db.insert(payments).values({
      orderId: order.id,
      stripePaymentIntentId: paymentIntent.id,
      amount: total.toFixed(2),
      currency: "GBP",
      status: paymentIntent.status,
    });

    await db.insert(orderStatusHistory).values({
      orderId: order.id,
      toStatus: "payment_pending",
      note: "Payment intent created",
    });

    return {
      clientSecret: paymentIntent.client_secret,
      orderId: order.id,
      orderNumber,
      total: total.toFixed(2),
      subtotal: subtotal.toFixed(2),
      shippingFee: shippingFee.toFixed(2),
      discountTotal: discountTotal.toFixed(2),
      vatTotal: vatTotal.toFixed(2),
      items: lineItems,
    };
  }

  private async calculateDiscount(code: string, subtotal: number, userId: string): Promise<number> {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, code.toUpperCase()), eq(coupons.isActive, 1)))
      .limit(1);

    if (!coupon) return 0;
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return 0;
    if (coupon.maxUses != null && coupon.currentUses >= coupon.maxUses) return 0;

    const minOrder = Number(coupon.minOrder);
    if (subtotal < minOrder) return 0;

    const [existing] = await db
      .select({ id: couponUsage.id })
      .from(couponUsage)
      .where(and(eq(couponUsage.couponId, coupon.id), eq(couponUsage.userId, userId)))
      .limit(1);

    if (existing) return 0;

    if (coupon.type === "percentage") {
      return Math.round((subtotal * Number(coupon.value)) / 100 * 100) / 100;
    }
    if (coupon.type === "fixed_amount") {
      return Math.min(Number(coupon.value), subtotal);
    }

    return 0;
  }

  private async resolveVariantFromConsultation(consultationId: string) {
    const [consultation] = await db
      .select({ treatmentId: consultations.treatmentId })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) {
      throw new BadRequestException("Consultation not found");
    }

    const [tp] = await db
      .select({ productId: treatmentProducts.productId })
      .from(treatmentProducts)
      .where(eq(treatmentProducts.treatmentId, consultation.treatmentId))
      .limit(1);

    if (!tp) {
      throw new BadRequestException("No product linked to this consultation");
    }

    const [variant] = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.productId, tp.productId),
          eq(productVariants.status, "active"),
        ),
      )
      .orderBy(productVariants.price)
      .limit(1);

    if (!variant) {
      throw new BadRequestException("No active variant for this treatment");
    }

    return variant;
  }

  async processWebhook(rawBody: Buffer, signature: string) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret || webhookSecret === "whsec_placeholder") {
      throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
    }

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err: any) {
      this.logger.error(`Webhook signature verification failed: ${err.message}`);
      throw new BadRequestException(`Webhook Error: ${err.message}`);
    }

    const [existing] = await db
      .select({ id: processedWebhooks.id })
      .from(processedWebhooks)
      .where(eq(processedWebhooks.stripeEventId, event.id))
      .limit(1);

    if (existing) {
      this.logger.log(`Webhook ${event.id} already processed — deduplicated`);
      return { received: true, deduplicated: true };
    }

    await db.insert(processedWebhooks).values({
      stripeEventId: event.id,
      eventType: event.type,
    });

    switch (event.type) {
      case "payment_intent.succeeded":
        await this.handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;
      case "payment_intent.payment_failed":
        await this.handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
        break;
      case "charge.refunded":
        await this.handleRefunded(event.data.object as Stripe.Charge);
        break;
      default:
        this.logger.log(`Unhandled webhook event type: ${event.type}`);
    }

    return { received: true };
  }

  private async handlePaymentSucceeded(pi: Stripe.PaymentIntent) {
    const orderId = pi.metadata.orderId;
    if (!orderId) return;

    await db
      .update(orders)
      .set({ status: "paid", updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    await db
      .update(payments)
      .set({
        status: "succeeded",
        stripeChargeId: (pi as any).latest_charge ?? null,
        updatedAt: new Date(),
      })
      .where(eq(payments.stripePaymentIntentId, pi.id));

    await db.insert(orderStatusHistory).values({
      orderId,
      fromStatus: "payment_pending",
      toStatus: "paid",
      note: "Payment confirmed via Stripe",
    });

    this.logger.log(`Order ${orderId} marked as paid`);
  }

  private async handlePaymentFailed(pi: Stripe.PaymentIntent) {
    const orderId = pi.metadata.orderId;
    if (!orderId) return;

    await db
      .update(orders)
      .set({ status: "payment_failed", updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    await db
      .update(payments)
      .set({ status: "failed", updatedAt: new Date() })
      .where(eq(payments.stripePaymentIntentId, pi.id));

    await db.insert(orderStatusHistory).values({
      orderId,
      fromStatus: "payment_pending",
      toStatus: "payment_failed",
      note: "Payment failed",
    });

    this.logger.warn(`Payment failed for order ${orderId}`);
  }

  private async handleRefunded(charge: Stripe.Charge) {
    if (!charge.payment_intent) return;
    const piId = typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent.id;

    const [payment] = await db
      .select({ id: payments.id, orderId: payments.orderId })
      .from(payments)
      .where(eq(payments.stripePaymentIntentId, piId))
      .limit(1);

    if (!payment) return;

    await db
      .update(orders)
      .set({ status: "refunded", updatedAt: new Date() })
      .where(eq(orders.id, payment.orderId));

    await db.insert(orderStatusHistory).values({
      orderId: payment.orderId,
      fromStatus: "paid",
      toStatus: "refunded",
      note: "Refund processed via Stripe",
    });

    this.logger.log(`Order ${payment.orderId} marked as refunded`);
  }

  async createRefund(dto: {
    orderId: string;
    amount?: number;
    reason?: string;
    changedBy?: string;
  }) {
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, dto.orderId))
      .limit(1);

    if (!payment) throw new BadRequestException("No payment found for this order");

    const stripeRefund = await this.stripe.refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      amount: dto.amount ? Math.round(dto.amount * 100) : undefined,
      reason: "requested_by_customer" as any,
    });

    await db.insert(refunds).values({
      paymentId: payment.id,
      stripeRefundId: stripeRefund.id,
      amount: (stripeRefund.amount / 100).toFixed(2),
      reason: dto.reason ?? undefined,
      status: stripeRefund.status ?? "succeeded",
    } as any);

    await db
      .update(orders)
      .set({ status: "refunded", updatedAt: new Date() })
      .where(eq(orders.id, dto.orderId));

    await db.insert(orderStatusHistory).values({
      orderId: dto.orderId,
      fromStatus: "paid",
      toStatus: "refunded",
      changedBy: dto.changedBy || null,
      note: dto.reason || "Refund processed",
    });

    return {
      refunded: true,
      refundId: stripeRefund.id,
      amount: (stripeRefund.amount / 100).toFixed(2),
    };
  }
}
