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
  invoices,
  inventory,
  users,
  settings,
  auditLogs,
  AUDIT_ACTIONS,
} from "@excelrx/database";
import { eq, and, or, gt, gte, inArray, isNull, sql, desc } from "drizzle-orm";
import PDFDocument from "pdfkit";
import { StorageService } from "../storage/storage.service";
import { EmailService } from "../email/email.service";

const VAT_RATE_PRESCRIPTION = 0;
const VAT_RATE_OTC = 20;
const VAT_SETTING_KEYS = {
  otc: "vat_rate_otc",
  prescription: "vat_rate_prescription",
} as const;

@Injectable()
export class PaymentsService {
  private stripe: Stripe;
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly storageService: StorageService,
    private readonly emailService: EmailService,
  ) {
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
    
    // Idempotency check: if there's already a pending order for this consultation, return it
    if (dto.consultationId) {
      const [existingOrder] = await db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          status: orders.status,
          total: orders.total,
        })
        .from(orders)
        .where(
          and(
            eq(orders.consultationId, dto.consultationId),
            eq(orders.status, "payment_pending"),
          ),
        )
        .orderBy(desc(orders.createdAt))
        .limit(1);

      if (existingOrder) {
        this.logger.log(`Returning existing pending order ${existingOrder.orderNumber} for consultation ${dto.consultationId}`);
        
        const [payment] = await db
          .select()
          .from(payments)
          .where(eq(payments.orderId, existingOrder.id))
          .limit(1);

        if (payment?.stripePaymentIntentId) {
          const paymentIntent = await this.stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
          
          if (paymentIntent.status === "requires_payment_method" || paymentIntent.status === "requires_confirmation") {
            const existingItems = await db
              .select({
                variantId: orderItems.variantId,
                productName: orderItems.productName,
                variantName: orderItems.variantName,
                quantity: orderItems.quantity,
                unitPrice: orderItems.unitPrice,
                totalPrice: orderItems.totalPrice,
                vatRate: orderItems.vatRate,
                isPrescriptionOnly: orderItems.isPrescriptionOnly,
              })
              .from(orderItems)
              .where(eq(orderItems.orderId, existingOrder.id));

            const mappedItems = existingItems.map((li) => ({
              variantId: li.variantId!,
              productName: li.productName!,
              variantName: li.variantName || "",
              quantity: li.quantity!,
              unitPrice: Number(li.unitPrice),
              totalPrice: Number(li.totalPrice),
              vatRate: Number(li.vatRate),
              isPrescriptionOnly: li.isPrescriptionOnly === 1,
            }));

            // Issue #30: Return actual order values instead of hardcoded "0"
            const [orderData] = await db
              .select({
                subtotal: orders.subtotal,
                shippingFee: orders.shippingFee,
                discountTotal: orders.discountTotal,
                vatTotal: orders.vatTotal,
              })
              .from(orders)
              .where(eq(orders.id, existingOrder.id))
              .limit(1);

            return {
              clientSecret: paymentIntent.client_secret,
              orderId: existingOrder.id,
              orderNumber: existingOrder.orderNumber,
              total: existingOrder.total,
              subtotal: orderData?.subtotal ?? "0.00",
              shippingFee: orderData?.shippingFee ?? "0.00",
              discountTotal: orderData?.discountTotal ?? "0.00",
              vatTotal: orderData?.vatTotal ?? "0.00",
              items: mappedItems,
              existing: true,
            };
          }
        }
      }
    }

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

    const vatRates = await this.getVatRates();

    const lineItems = dto.items.map((item) => {
      const variant = variantRecords.find((v) => v.id === item.variantId)!;
      const unitPrice = Number(variant.price);
      const totalPrice = unitPrice * item.quantity;
      const vatRate = variant.isPrescriptionOnly ? vatRates.prescription : vatRates.otc;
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
    let appliedCoupon: { id: string } | null = null;
    if (dto.couponCode) {
      const couponDiscount = await this.calculateDiscount(dto.couponCode, subtotal, dto.userId);
      discountTotal = couponDiscount.discountTotal;
      appliedCoupon = { id: couponDiscount.couponId };
    }

    const shippingFee = subtotal >= 40 ? 0 : 4.99;
    const vatTotal = lineItems.reduce(
      (sum, li) => sum + li.totalPrice * (li.vatRate / 100),
      0,
    );
    // Issue #1: Include VAT in total sent to Stripe
    const total = Math.round((subtotal - discountTotal + shippingFee + vatTotal) * 100) / 100;

    const finalAmount = Math.round(total * 100);
    if (finalAmount < 30) {
      throw new BadRequestException("Minimum payment amount is £0.30");
    }

    const orderNumber = `EXL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    // Issue #6: Wrap all DB operations in a transaction for atomicity
    const result = await db.transaction(async (tx) => {
      const [order] = await tx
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
          couponCode: dto.couponCode?.toUpperCase() || null,
        })
        .returning();

      if (!order) throw new Error("Failed to create order");

      if (appliedCoupon) {
        await this.reserveCouponUsage(tx, appliedCoupon, dto.userId, order.id);
      }

      await tx.insert(orderItems).values(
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

      let paymentIntent;
      try {
        paymentIntent = await this.stripe.paymentIntents.create({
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
      } catch (stripeErr) {
        this.logger.error(`Stripe API error: ${(stripeErr as Error).message}`);
        throw stripeErr; // Transaction will roll back
      }

      this.logger.log(`Stripe payment intent created: ${paymentIntent.id}, status: ${paymentIntent.status}, client_secret: ${paymentIntent.client_secret ? 'present' : 'MISSING'}`);

      await tx.insert(payments).values({
        orderId: order.id,
        stripePaymentIntentId: paymentIntent.id,
        amount: total.toFixed(2),
        currency: "GBP",
        status: paymentIntent.status,
      });

      await tx.insert(orderStatusHistory).values({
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
    });

    return result;
  }

  private async calculateDiscount(
    code: string,
    subtotal: number,
    userId: string,
  ): Promise<{ couponId: string; discountTotal: number }> {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, code.toUpperCase()), eq(coupons.isActive, 1)))
      .limit(1);

    if (!coupon) {
      throw new BadRequestException("Invalid coupon code");
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      throw new BadRequestException("Coupon has expired");
    }
    if (coupon.maxUses != null && coupon.currentUses >= coupon.maxUses) {
      throw new BadRequestException("Coupon usage limit reached");
    }

    const minOrder = Number(coupon.minOrder);
    if (subtotal < minOrder) {
      throw new BadRequestException(`Minimum order amount of £${minOrder.toFixed(2)} required`);
    }

    const [existing] = await db
      .select({ id: couponUsage.id })
      .from(couponUsage)
      .where(and(eq(couponUsage.couponId, coupon.id), eq(couponUsage.userId, userId)))
      .limit(1);

    if (existing) {
      throw new BadRequestException("You have already used this coupon");
    }

    if (coupon.type === "percentage") {
      return {
        couponId: coupon.id,
        discountTotal: Math.round(subtotal * (Number(coupon.value) / 100) * 100) / 100,
      };
    }
    if (coupon.type === "fixed_amount") {
      return {
        couponId: coupon.id,
        discountTotal: Math.min(Number(coupon.value), subtotal),
      };
    }

    return { couponId: coupon.id, discountTotal: 0 };
  }

  private async reserveCouponUsage(
    tx: Pick<typeof db, "select" | "update" | "insert">,
    coupon: { id: string },
    userId: string,
    orderId: string,
  ) {
    const [existing] = await tx
      .select({ id: couponUsage.id })
      .from(couponUsage)
      .where(and(eq(couponUsage.couponId, coupon.id), eq(couponUsage.userId, userId)))
      .limit(1);

    if (existing) {
      throw new BadRequestException("You have already used this coupon");
    }

    const [reserved] = await tx
      .update(coupons)
      .set({ currentUses: sql`${coupons.currentUses} + 1`, updatedAt: new Date() })
      .where(
        and(
          eq(coupons.id, coupon.id),
          eq(coupons.isActive, 1),
          or(isNull(coupons.expiresAt), gt(coupons.expiresAt, new Date())),
          or(isNull(coupons.maxUses), gt(coupons.maxUses, coupons.currentUses)),
        ),
      )
      .returning({ id: coupons.id });

    if (!reserved) {
      throw new BadRequestException("Coupon usage limit reached");
    }

    const [usage] = await tx
      .insert(couponUsage)
      .values({ couponId: coupon.id, orderId, userId })
      .onConflictDoNothing({ target: [couponUsage.couponId, couponUsage.userId] })
      .returning({ id: couponUsage.id });

    if (!usage) {
      throw new BadRequestException("You have already used this coupon");
    }
  }

  private async getVatRates(): Promise<{ otc: number; prescription: number }> {
    const rows = await db.select().from(settings);
    const valueByKey = new Map(rows.map((row) => [row.key, row.value]));

    return {
      otc: this.parseVatRate(valueByKey.get(VAT_SETTING_KEYS.otc), VAT_RATE_OTC),
      prescription: this.parseVatRate(
        valueByKey.get(VAT_SETTING_KEYS.prescription),
        VAT_RATE_PRESCRIPTION,
      ),
    };
  }

  private parseVatRate(value: string | null | undefined, fallback: number): number {
    if (value == null || value === "") return fallback;

    let parsedValue: unknown = value;
    try {
      parsedValue = JSON.parse(value);
    } catch {
      parsedValue = value;
    }

    const numericValue = typeof parsedValue === "number" ? parsedValue : Number(parsedValue);
    if (!Number.isFinite(numericValue) || numericValue < 0 || numericValue > 100) {
      return fallback;
    }

    return numericValue;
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
    } catch (err: unknown) {
      this.logger.error(`Webhook signature verification failed: ${(err as Error).message}`);
      throw new BadRequestException(`Webhook Error: ${(err as Error).message}`);
    }

    // Issue #3: Use INSERT ON CONFLICT for atomic idempotency (no race condition)
    const insertResult = await db
      .insert(processedWebhooks)
      .values({
        stripeEventId: event.id,
        eventType: event.type,
      })
      .onConflictDoNothing({ target: processedWebhooks.stripeEventId })
      .returning({ id: processedWebhooks.id });

    if (insertResult.length === 0) {
      this.logger.log(`Webhook ${event.id} already processed — deduplicated`);
      return { received: true, deduplicated: true };
    }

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
    const userId = pi.metadata.userId;
    if (!orderId) return;

    // Issue #32: Read actual order status for fromStatus
    const [currentOrder] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    const fromStatus = currentOrder?.status ?? "payment_pending";

    await db
      .update(orders)
      .set({ status: "paid", updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    await db
      .update(payments)
      .set({
        status: "succeeded",
        stripeChargeId: typeof pi.latest_charge === "string" ? pi.latest_charge : (pi.latest_charge as { id: string })?.id ?? null,
        updatedAt: new Date(),
      })
      .where(eq(payments.stripePaymentIntentId, pi.id));

    await db.insert(orderStatusHistory).values({
      orderId,
      fromStatus,
      toStatus: "paid",
      note: "Payment confirmed via Stripe",
    });

    this.logger.log(`Order ${orderId} marked as paid`);

    await this.decrementInventory(orderId);
    await this.recordCouponUsage(orderId, userId);
    await this.generateInvoiceAuto(orderId);
    await this.sendOrderConfirmationEmail(orderId, userId);
  }

  private async decrementInventory(orderId: string) {
    try {
      const items = await db
        .select({ variantId: orderItems.variantId, quantity: orderItems.quantity })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      if (items.length === 0) return;

      await db.transaction(async (tx) => {
        for (const item of items) {
          const result = await tx
            .update(inventory)
            .set({
              quantity: sql`${inventory.quantity} - ${item.quantity}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(inventory.variantId, item.variantId),
                gte(inventory.quantity, item.quantity),
              ),
            )
            .returning({ id: inventory.id, quantity: inventory.quantity, lowStockThreshold: inventory.lowStockThreshold });

          if (result.length === 0) {
            throw new Error(`Insufficient stock for variant ${item.variantId}, requested ${item.quantity}`);
          }

          const updated = result[0]!;
          if (updated.quantity <= updated.lowStockThreshold) {
            this.logger.warn(`LOW STOCK: variant ${item.variantId} quantity=${updated.quantity} threshold=${updated.lowStockThreshold}`);
          }
        }
      });
    } catch (err: unknown) {
      this.logger.error(`Failed to decrement inventory for order ${orderId}: ${(err as Error).message}. Inventory NOT decremented — manual review required.`);
    }
  }

  // Issue #31: Fix circular coupon usage logic — find coupon from order metadata, not from existing usage
  private async recordCouponUsage(orderId: string, userId?: string) {
    try {
      const [order] = await db
        .select({ discountTotal: orders.discountTotal, couponCode: orders.couponCode })
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      if (!order || Number(order.discountTotal) <= 0 || !userId) return;
      if (!order.couponCode) return;

      // Already recorded?
      const [existingUsage] = await db
        .select({ id: couponUsage.id })
        .from(couponUsage)
        .where(and(eq(couponUsage.orderId, orderId), eq(couponUsage.userId, userId)))
        .limit(1);

      if (existingUsage) return;

      // Find the coupon by code stored on the order
      const [couponRecord] = await db
        .select({ id: coupons.id })
        .from(coupons)
        .where(eq(coupons.code, order.couponCode))
        .limit(1);

      if (!couponRecord) return;

      await db.insert(couponUsage).values({
        couponId: couponRecord.id,
        orderId,
        userId,
      });

      await db
        .update(coupons)
        .set({ currentUses: sql`${coupons.currentUses} + 1`, updatedAt: new Date() })
        .where(eq(coupons.id, couponRecord.id));
    } catch (err: unknown) {
      this.logger.error(`Failed to record coupon usage for order ${orderId}: ${(err as Error).message}`);
    }
  }

  private async sendOrderConfirmationEmail(orderId: string, userId?: string) {
    try {
      if (!userId) return;

      const [user] = await db
        .select({ email: users.email, firstName: users.firstName })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!user) return;

      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      if (!order) return;

      await this.emailService.sendOrderConfirmationEmail(
        user.email,
        order.orderNumber,
        order.total,
        user.firstName,
      );

      this.logger.log(`Order confirmation email sent for order ${orderId} to ${user.email}`);
    } catch (err: unknown) {
      this.logger.error(`Failed to send order confirmation email for order ${orderId}: ${(err as Error).message}`);
    }
  }

  private async generateInvoiceAuto(orderId: string) {
    try {
      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      if (!order) return;

      const [existing] = await db
        .select({ id: invoices.id })
        .from(invoices)
        .where(eq(invoices.orderId, orderId))
        .limit(1);

      if (existing) return;

      const [customer] = await db
        .select({ firstName: users.firstName, lastName: users.lastName, email: users.email })
        .from(users)
        .where(eq(users.id, order.userId))
        .limit(1);

      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      const doc = new PDFDocument({ size: "A4", margin: 50 });
      const chunks: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => chunks.push(chunk));

      // Issue #29: Add error handler to reject promise on PDF generation failure
      const pdfPromise = new Promise<Buffer>((resolve, reject) => {
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", (err: Error) => reject(err));
      });

      doc.fontSize(20).font("Helvetica-Bold").text("INVOICE", { align: "right" });
      doc.fontSize(10).font("Helvetica").text(`Invoice #: ${order.orderNumber}`);
      doc.text(`Order #: ${order.orderNumber}`);
      doc.text(`Date: ${new Date(order.createdAt!).toLocaleDateString("en-GB")}`);
      doc.text(`Status: ${order.status}`);
      doc.moveDown(1);

      doc.fontSize(12).font("Helvetica-Bold").text("ExcelRx Pharmacy");
      doc.fontSize(10).font("Helvetica").text("UK Registered Pharmacy");
      doc.moveDown(1);

      if (customer) {
        doc.fontSize(10).font("Helvetica-Bold").text("Bill To:");
        doc.fontSize(10).font("Helvetica").text(`${customer.firstName || ""} ${customer.lastName || ""}`.trim() || "Customer");
        doc.text(customer.email);
        if (order.billingAddress) {
          try {
            const addr = JSON.parse(order.billingAddress);
            if (addr.line1) doc.text(addr.line1);
            if (addr.city) doc.text(`${addr.city}${addr.postcode ? `, ${addr.postcode}` : ""}`);
            if (addr.country) doc.text(addr.country);
          } catch {}
        }
        doc.moveDown(1);
      }

      doc.fontSize(10).font("Helvetica-Bold").text("Item", 50, doc.y, { continued: true, width: 250 });
      doc.text("Qty", { continued: true, width: 50, align: "right" });
      doc.text("Price", { continued: true, width: 80, align: "right" });
      doc.text("Total", { align: "right" });
      doc.moveDown(0.5);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#cccccc");
      doc.moveDown(0.5);

      for (const item of items) {
        const y = doc.y;
        doc.fontSize(10).font("Helvetica").text(item.productName, 50, y, { width: 250 });
        doc.text(String(item.quantity), 300, y, { width: 50, align: "right" });
        doc.text(`£${Number(item.unitPrice).toFixed(2)}`, 350, y, { width: 80, align: "right" });
        doc.text(`£${Number(item.totalPrice).toFixed(2)}`, 430, y, { width: 115, align: "right" });
        doc.moveDown(0.5);
      }

      doc.moveDown(1);
      doc.moveTo(350, doc.y).lineTo(545, doc.y).stroke("#cccccc");
      doc.moveDown(0.5);

      const rightX = 350;
      doc.fontSize(10).font("Helvetica").text("Subtotal:", rightX, doc.y, { width: 80 });
      doc.text(`£${Number(order.subtotal).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
      doc.moveDown(0.3);

      if (Number(order.shippingFee) > 0) {
        doc.text("Shipping:", rightX, doc.y, { width: 80 });
        doc.text(`£${Number(order.shippingFee).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
        doc.moveDown(0.3);
      }

      if (Number(order.vatTotal) > 0) {
        doc.text("VAT:", rightX, doc.y, { width: 80 });
        doc.text(`£${Number(order.vatTotal).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
        doc.moveDown(0.3);
      }

      if (Number(order.discountTotal) > 0) {
        doc.text("Discount:", rightX, doc.y, { width: 80 });
        doc.text(`-£${Number(order.discountTotal).toFixed(2)}`, rightX + 80, doc.y - 12, { width: 115, align: "right" });
        doc.moveDown(0.3);
      }

      doc.moveDown(0.3);
      doc.fontSize(12).font("Helvetica-Bold").text("Total:", rightX, doc.y, { width: 80 });
      doc.fontSize(12).text(`£${Number(order.total).toFixed(2)}`, rightX + 80, doc.y - 15, { width: 115, align: "right" });

      doc.moveDown(4);
      doc.fontSize(9).font("Helvetica").text("ExcelRx — UK Registered Pharmacy", { align: "center" });
      doc.end();

      const pdfBuffer = await pdfPromise;
      const filename = `invoice-${order.orderNumber}.pdf`;
      const { url } = await this.storageService.uploadFile(pdfBuffer, filename, "application/pdf", "invoices");

      const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;

      await db.insert(invoices).values({
        orderId,
        invoiceNumber,
        pdfUrl: url,
        issuedAt: new Date(),
      });

      this.logger.log(`Invoice generated for order ${orderId}: ${invoiceNumber}`);
    } catch (err: unknown) {
      this.logger.error(`Failed to auto-generate invoice for order ${orderId}: ${(err as Error).message}`);
    }
  }

  private async handlePaymentFailed(pi: Stripe.PaymentIntent) {
    const orderId = pi.metadata.orderId;
    if (!orderId) return;

    // Issue #32: Read actual order status for fromStatus
    const [currentOrder] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    const fromStatus = currentOrder?.status ?? "payment_pending";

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
      fromStatus,
      toStatus: "payment_failed",
      note: "Payment failed",
    });

    this.logger.warn(`Payment failed for order ${orderId}`);
  }

  // Issue #25: Check refund amount vs charge amount, use actual order status
  // Issue #4: Partial refunds should not mark order as fully refunded
  private async handleRefunded(charge: Stripe.Charge) {
    if (!charge.payment_intent) return;
    const piId = typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent.id;

    const [payment] = await db
      .select({ id: payments.id, orderId: payments.orderId, amount: payments.amount })
      .from(payments)
      .where(eq(payments.stripePaymentIntentId, piId))
      .limit(1);

    if (!payment) return;

    // Read actual order status for fromStatus (Issue #32)
    const [currentOrder] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, payment.orderId))
      .limit(1);

    const fromStatus = currentOrder?.status ?? "paid";

    // Determine if this is a full or partial refund
    const chargeAmountRefunded = charge.amount_refunded; // in cents
    const chargeAmount = charge.amount; // in cents
    const isFullRefund = chargeAmountRefunded >= chargeAmount;
    const newStatus = isFullRefund ? "refunded" : "partially_refunded";

    await db
      .update(orders)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(eq(orders.id, payment.orderId));

    await db.insert(orderStatusHistory).values({
      orderId: payment.orderId,
      fromStatus,
      toStatus: newStatus,
      note: isFullRefund ? "Full refund processed via Stripe" : `Partial refund of £${(chargeAmountRefunded / 100).toFixed(2)} processed via Stripe`,
    });

    this.logger.log(`Order ${payment.orderId} marked as ${newStatus}`);
  }

  async createRefund(dto: {
    orderId: string;
    amount?: number;
    reason?: string;
    changedBy?: string;
  }) {
    const [order] = await db.select({ id: orders.id, status: orders.status }).from(orders).where(eq(orders.id, dto.orderId)).limit(1);
    if (!order) throw new BadRequestException("Order not found");
    if (order.status !== "paid" && order.status !== "processing" && order.status !== "partially_refunded") {
      throw new BadRequestException(`Cannot refund order in "${order.status}" status. Only "paid", "processing" or "partially_refunded" orders can be refunded.`);
    }

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, dto.orderId))
      .limit(1);

    if (!payment) throw new BadRequestException("No payment found for this order");

    // Issue #5: Validate refund amount against remaining balance
    const existingRefunds = await db
      .select({ amount: refunds.amount })
      .from(refunds)
      .where(eq(refunds.paymentId, payment.id));

    const totalRefunded = existingRefunds.reduce((sum, r) => sum + Number(r.amount), 0);
    const paymentAmount = Number(payment.amount);
    const remainingRefundable = paymentAmount - totalRefunded;

    if (remainingRefundable <= 0) {
      throw new BadRequestException("This order has already been fully refunded");
    }

    const refundAmount = dto.amount ?? remainingRefundable;
    if (refundAmount > remainingRefundable) {
      throw new BadRequestException(
        `Refund amount £${refundAmount.toFixed(2)} exceeds remaining refundable balance of £${remainingRefundable.toFixed(2)}`
      );
    }
    if (refundAmount <= 0) {
      throw new BadRequestException("Refund amount must be greater than 0");
    }

    const stripeRefund = await this.stripe.refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      amount: Math.round(refundAmount * 100),
      reason: "requested_by_customer",
    });

    await db.insert(refunds).values({
      paymentId: payment.id,
      stripeRefundId: stripeRefund.id,
      amount: (stripeRefund.amount / 100).toFixed(2),
      reason: dto.reason || null,
      status: stripeRefund.status ?? "succeeded",
    });

    // Issue #4: Only mark as fully refunded if total refunds equal payment amount
    const newTotalRefunded = totalRefunded + (stripeRefund.amount / 100);
    const isFullRefund = newTotalRefunded >= paymentAmount;
    const newStatus = isFullRefund ? "refunded" : "partially_refunded";

    await db
      .update(orders)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(eq(orders.id, dto.orderId));

    await db.insert(orderStatusHistory).values({
      orderId: dto.orderId,
      fromStatus: order.status,
      toStatus: newStatus,
      changedBy: dto.changedBy || null,
      note: dto.reason || (isFullRefund ? "Full refund processed" : `Partial refund of £${(stripeRefund.amount / 100).toFixed(2)}`),
    });

    const [refundRecord] = await db
      .select()
      .from(refunds)
      .where(eq(refunds.stripeRefundId, stripeRefund.id))
      .limit(1);

    if (refundRecord) {
      await db.insert(auditLogs).values({
        actorId: dto.changedBy || null,
        action: AUDIT_ACTIONS.ADMIN_REFUND_CREATED,
        entityType: "refund",
        entityId: refundRecord.id,
        newData: refundRecord as unknown as Record<string, unknown>,
      });
    }

    return {
      refunded: true,
      refundId: stripeRefund.id,
      amount: (stripeRefund.amount / 100).toFixed(2),
      isFullRefund,
      remainingRefundable: (remainingRefundable - (stripeRefund.amount / 100)).toFixed(2),
    };
  }
}
