import { Injectable, BadRequestException, ConflictException, ForbiddenException, Logger } from "@nestjs/common";
import Stripe from "stripe";
import { randomUUID } from "crypto";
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
  consultations,
  prescriptions,
  treatmentProducts,
  invoices,
  inventory,
  inventoryMovements,
  users,
  settings,
  auditLogs,
  AUDIT_ACTIONS,
} from "@excelrx/database";
import { eq, and, gte, inArray, sql } from "drizzle-orm";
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
    idempotencyKey?: string;
    shippingAddress?: any;
    billingAddress?: any;
  }) {
    this.logger.log(`Creating payment intent for user ${dto.userId}, consultationId: ${dto.consultationId}, items: ${JSON.stringify(dto.items)}`);

    // --- Idempotency ---
    // A stable key guarantees that retries and double-invoked frontend effects
    // (React StrictMode double-mount, navigation remounts, accidental double
    // clicks) reuse the SAME order + payment instead of creating duplicates.
    // The unique index on orders.idempotency_key is a hard DB-level guarantee,
    // and the Stripe Idempotency-Key header prevents duplicate PaymentIntents
    // (and therefore duplicate charges) at Stripe.
    // Resolve a stable idempotency key. Prefer the client-supplied key. A
    // client key is the only safe stable identity for a purchase: it is generated
    // once per checkout attempt and cleared after a successful payment, so the
    // SAME attempt retries with the SAME key (dedup) while a genuinely NEW
    // purchase gets a NEW key (no Stripe conflict). If the client omits a key
    // (e.g. stale build), we must NOT derive a stable per-consultation key —
    // that would be reused across separate purchases of the same consultation
    // and trigger Stripe's "keys can only be used with the same parameters"
    // error. So the fallback is a fresh, single-use key per request: it cannot
    // collide with a prior Stripe PaymentIntent, at the cost of losing server
    // dedup for un-keyed clients (the frontend always sends a key).
    const effectiveKey = dto.idempotencyKey
      || (dto.consultationId ? `consultation:${dto.consultationId}:${randomUUID()}` : null)
      || (dto.items && dto.items.length ? `cart:${dto.userId}:${this.hashItems(dto.items)}:${randomUUID()}` : null);

    if (effectiveKey) {
      const [existingOrder] = await db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          status: orders.status,
          total: orders.total,
        })
        .from(orders)
        .where(and(eq(orders.idempotencyKey, effectiveKey), eq(orders.userId, dto.userId)))
        .limit(1);

      if (existingOrder) {
        if (existingOrder.status === "payment_pending") {
          // Exact in-flight duplicate (StrictMode remount, double-click, retry): reuse it.
          this.logger.log(`Idempotent reuse: returning existing order ${existingOrder.orderNumber} (status ${existingOrder.status}) for key ${effectiveKey}`);
          return this.returnExistingOrder(existingOrder.id, existingOrder.orderNumber, existingOrder.status, existingOrder.total);
        }
        // A prior order for this key already finished (paid, refunded, failed...).
        // That means the SAME idempotency key is being reused for a DIFFERENT
        // purchase. Idempotency keys are single-use per purchase: Stripe rejects
        // reusing a key whose PaymentIntent already completed with a different
        // request ("Keys for idempotent requests can only be used with the same
        // parameters"). A genuine retry of the SAME purchase is still
        // payment_pending and is returned above. Reaching here indicates the
        // client reused a finished key for a new purchase — reject clearly so it
        // starts a fresh checkout (new key) instead of crashing Stripe or
        // creating duplicate charges.
        throw new ConflictException(
          "This checkout session has already been completed. Please start a new checkout to place another order.",
        );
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

    // --- Stock guard (prevents overselling, accounts for reservations) ---
    // Check available = quantity - reserved_quantity to prevent taking payment
    // for stock already reserved by concurrent checkouts.
    const invRows = await db
      .select({
        variantId: inventory.variantId,
        quantity: inventory.quantity,
        reservedQuantity: inventory.reservedQuantity,
      })
      .from(inventory)
      .where(inArray(inventory.variantId, variantIds));
    const invByVariant = new Map(invRows.map((r) => [r.variantId, r]));
    for (const item of dto.items) {
      const inv = invByVariant.get(item.variantId);
      const available = inv ? inv.quantity - inv.reservedQuantity : 0;
      if (item.quantity > available) {
        const v = variantRecords.find((vr) => vr.id === item.variantId);
        throw new BadRequestException(
          `Only ${available} of "${v?.productName ?? "this item"}" available. Please reduce the quantity.`,
        );
      }
    }

    // --- POM gate (INV-03) ---
    // Prescription-only (POM) medicines may ONLY be purchased through a completed,
    // doctor-approved consultation that issued a prescription covering the
    // purchased product. This enforces UK pharmacy compliance (HMR 2012 / MHRA /
    // GPhC). The web UI also routes POMs to the consultation flow, but the API is
    // the authoritative guard: a crafted direct-checkout request is rejected here.
    const pomVariants = variantRecords.filter((v) => v.isPrescriptionOnly);
    if (pomVariants.length > 0) {
      if (!dto.consultationId) {
        throw new BadRequestException(
          "Prescription-only items require a completed consultation. Please start a consultation before purchasing.",
        );
      }
      await this.assertConsultationAuthorizesPrescription(
        dto.consultationId,
        dto.userId,
        pomVariants,
      );
    }

    // --- Double-charge protection: a consultation may yield only ONE purchased
    // order. The idempotency key is single-use per checkout *attempt*; a fresh
    // attempt (new tab, hard refresh, or post-payment key clear) gets a new key
    // and would otherwise create a second order and charge the card again. This
    // authoritative guard blocks that.
    if (dto.consultationId) {
      const existingPurchase = await this.resolveDuplicateConsultationOrder(dto.consultationId);
      if (existingPurchase) return existingPurchase;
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

    const shippingFee = subtotal >= 40 ? 0 : 4.99;
    const vatTotal = lineItems.reduce(
      (sum, li) => sum + li.totalPrice * (li.vatRate / 100),
      0,
    );
    // Issue #1: Include VAT in total sent to Stripe
    const total = Math.round((subtotal + shippingFee + vatTotal) * 100) / 100;

    const finalAmount = Math.round(total * 100);
    if (finalAmount < 30) {
      throw new BadRequestException("Minimum payment amount is £0.30");
    }

    const orderNumber = `EXL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    // Issue #6: Wrap all DB operations in a transaction for atomicity.
    // The idempotency key is claimed atomically: if a concurrent/retried request
    // already created the order for this key, onConflictDoNothing makes us return
    // the existing order instead of a duplicate.
    const result = await db.transaction(async (tx) => {
      const [claimed] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: dto.userId,
          consultationId: dto.consultationId || null,
          idempotencyKey: effectiveKey,
          status: "payment_pending",
          subtotal: subtotal.toFixed(2),
          shippingFee: shippingFee.toFixed(2),
          discountTotal: "0.00",
          vatTotal: vatTotal.toFixed(2),
          total: total.toFixed(2),
          currency: "GBP",
          shippingAddress: dto.shippingAddress ? JSON.stringify(dto.shippingAddress) : null,
          billingAddress: dto.billingAddress ? JSON.stringify(dto.billingAddress) : null,
        })
        .onConflictDoNothing({ target: orders.idempotencyKey })
        .returning();

      if (!claimed) {
        if (effectiveKey) {
          const [existing] = await tx
            .select({ id: orders.id, orderNumber: orders.orderNumber, status: orders.status, total: orders.total })
            .from(orders)
            .where(eq(orders.idempotencyKey, effectiveKey))
            .limit(1);
          if (existing) {
            return { existingOrderId: existing.id, orderNumber: existing.orderNumber, status: existing.status, total: existing.total };
          }
        }
        throw new Error("Failed to create order");
      }

      await tx.insert(orderItems).values(
        lineItems.map((li) => ({
          orderId: claimed.id,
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
      paymentIntent = await this.stripe.paymentIntents.create(
        {
          amount: finalAmount,
          currency: "gbp",
          // BUG-22: disable Stripe Link and wallet methods. Stripe Link saves a
          // customer's card keyed by email in the browser, so on a shared device a
          // different logged-in user who enters the same email is offered the
          // previous user's saved card. We collect card details only — the app
          // never stores card data, and card-only avoids cross-account leakage.
          payment_method_types: ["card"],
          payment_method_options: {
            card: {
              request_three_d_secure: "automatic",
            },
          },
          metadata: {
              orderId: claimed.id,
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
          },
          effectiveKey ? { idempotencyKey: effectiveKey } : undefined,
        );
      } catch (stripeErr) {
        this.logger.error(`Stripe API error: ${(stripeErr as Error).message}`);
        throw stripeErr; // Transaction will roll back
      }

      this.logger.log(`Stripe payment intent created: ${paymentIntent.id}, status: ${paymentIntent.status}, client_secret: ${paymentIntent.client_secret ? 'present' : 'MISSING'}`);

      await tx.insert(payments).values({
        orderId: claimed.id,
        stripePaymentIntentId: paymentIntent.id,
        amount: total.toFixed(2),
        currency: "GBP",
        status: paymentIntent.status,
      });

      await tx.insert(orderStatusHistory).values({
        orderId: claimed.id,
        toStatus: "payment_pending",
        note: "Payment intent created",
      });

      // --- Reserve stock for all items ---
      // Guarded UPDATE: only succeeds if available (quantity - reserved) >= requested.
      // Idempotent via the movement unique index on (source_type, source_id, variant_id).
      for (const item of dto.items!) {
        const [reserveResult] = await tx
          .update(inventory)
          .set({
            reservedQuantity: sql`${inventory.reservedQuantity} + ${item.quantity}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(inventory.variantId, item.variantId),
              sql`${inventory.quantity} - ${inventory.reservedQuantity} >= ${item.quantity}`,
            ),
          )
          .returning({ id: inventory.id, quantity: inventory.quantity, reserved: inventory.reservedQuantity });

        if (!reserveResult) {
          const v = variantRecords.find((vr) => vr.id === item.variantId);
          throw new BadRequestException(
            `Insufficient available stock for "${v?.productName ?? item.variantId}" to reserve. Please try again.`,
          );
        }

        // Write reservation movement (idempotent — onConflictDoNothing on the unique index)
        await tx
          .insert(inventoryMovements)
          .values({
            variantId: item.variantId,
            delta: -item.quantity, // negative = stock reserved/unavailable
            quantityBefore: reserveResult.reserved - item.quantity,
            quantityAfter: reserveResult.reserved,
            reason: `Reserved for order ${claimed.id}`,
            sourceType: "reservation",
            sourceId: claimed.id,
            actorId: dto.userId,
          })
          .onConflictDoNothing();
      }

      return {
        clientSecret: paymentIntent.client_secret,
        orderId: claimed.id,
        orderNumber,
        total: total.toFixed(2),
        subtotal: subtotal.toFixed(2),
        shippingFee: shippingFee.toFixed(2),
        discountTotal: "0.00",
        vatTotal: vatTotal.toFixed(2),
        items: lineItems,
      };
    });

    // If a concurrent request won the idempotency race, return the already-created order.
    if ((result as { existingOrderId?: string }).existingOrderId) {
      const r = result as { existingOrderId: string; orderNumber: string; status: string; total: any };
      return this.returnExistingOrder(r.existingOrderId, r.orderNumber, r.status, r.total);
    }

    return result;
  }

  private hashItems(items: Array<{ variantId: string; quantity: number }>): string {
    return items
      .map((i) => `${i.variantId}:${i.quantity}`)
      .sort()
      .join("|");
  }

  /**
   * INV-03 — POM purchase authorization.
   * Ensures a prescription-only item is only purchasable by the patient who owns
   * an approved consultation that produced a prescription covering that product.
   */
  private async assertConsultationAuthorizesPrescription(
    consultationId: string,
    userId: string,
    pomVariants: Array<{ productId: string }>,
  ) {
    const [consultation] = await db
      .select({
        id: consultations.id,
        patientId: consultations.patientId,
        treatmentId: consultations.treatmentId,
        status: consultations.status,
      })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) {
      throw new BadRequestException("Consultation not found");
    }
    if (consultation.patientId !== userId) {
      throw new BadRequestException("This consultation does not belong to the current user");
    }
    if (consultation.status !== "approved") {
      throw new BadRequestException(
        `Consultation is "${consultation.status}", not approved. A prescription can only be issued for an approved consultation.`,
      );
    }

    const [prescription] = await db
      .select({ id: prescriptions.id })
      .from(prescriptions)
      .where(eq(prescriptions.consultationId, consultationId))
      .limit(1);

    if (!prescription) {
      throw new BadRequestException("No prescription has been issued for this consultation");
    }

    const linked = await db
      .select({ productId: treatmentProducts.productId })
      .from(treatmentProducts)
      .where(eq(treatmentProducts.treatmentId, consultation.treatmentId));

    const allowedProductIds = new Set(linked.map((l) => l.productId));
    const uncovered = pomVariants.filter((v) => !allowedProductIds.has(v.productId));
    if (uncovered.length > 0) {
      throw new BadRequestException(
        "The prescription for this consultation does not cover the selected prescription-only product(s)",
      );
    }
  }

  /**
   * Double-charge protection for consultation (prescription) purchases.
   * A single consultation must produce at most ONE purchased order. Re-entering
   * checkout for the same consultation — in a new browser tab, after a hard
   * refresh, or after the client's idempotency key is cleared post-payment —
   * issues a new key, so the per-key idempotency check cannot catch it. This
   * guard is the authoritative backstop that prevents a second order (and a
   * second card charge) from being created against an already-purchased
   * consultation.
   */
  private async resolveDuplicateConsultationOrder(
    consultationId: string,
  ): Promise<any | null> {
    const existing = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        total: orders.total,
      })
      .from(orders)
      .where(eq(orders.consultationId, consultationId));

    if (existing.length === 0) return null;

    // An in-flight payment exists: reuse it so a second checkout session does
    // not spawn a duplicate order. The client confirms the same PaymentIntent.
    const pending = existing.find((o) => o.status === "payment_pending");
    if (pending) {
      return this.returnExistingOrder(pending.id, pending.orderNumber, pending.status, pending.total);
    }

    const PURCHASED = [
      "paid",
      "processing",
      "dispensed",
      "shipped",
      "delivered",
      "completed",
      "partially_refunded",
    ];
    const purchased = existing.find((o) => PURCHASED.includes(o.status));
    if (purchased) {
      throw new ConflictException(
        `This consultation has already been purchased (Order #${purchased.orderNumber}). A new consultation is required to place another order.`,
      );
    }

    // Remaining orders are only payment_failed / refunded — allow a fresh purchase.
    return null;
  }

  private async returnExistingOrder(orderId: string, orderNumber: string, status: string, total: any) {
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .limit(1);

    if (!payment?.stripePaymentIntentId) {
      // Order claimed but payment not yet created (rare race) — let the client retry.
      return { orderId, orderNumber, status, total: total?.toString?.() ?? String(total), existing: true, pending: true };
    }

    const paymentIntent = await this.stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);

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
      .where(eq(orderItems.orderId, orderId));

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

    const [orderData] = await db
      .select({
        subtotal: orders.subtotal,
        shippingFee: orders.shippingFee,
        discountTotal: orders.discountTotal,
        vatTotal: orders.vatTotal,
      })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    return {
      clientSecret: paymentIntent.client_secret,
      orderId,
      orderNumber,
      total: total?.toString?.() ?? String(total),
      subtotal: orderData?.subtotal ?? "0.00",
      shippingFee: orderData?.shippingFee ?? "0.00",
      discountTotal: orderData?.discountTotal ?? "0.00",
      vatTotal: orderData?.vatTotal ?? "0.00",
      items: mappedItems,
      existing: true,
      alreadyPaid: paymentIntent.status === "succeeded",
      status,
    };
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
      .select({
        treatmentId: consultations.treatmentId,
        selectedVariantId: consultations.selectedVariantId,
      })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) {
      throw new BadRequestException("Consultation not found");
    }

    // The patient's actual selection takes precedence. Resolve it authoritatively
    // from the DB (never trust a client-supplied price); fall back to the
    // treatment's default (first product, cheapest active variant) only when no
    // variant was selected at consultation time.
    if (consultation.selectedVariantId) {
      const [variant] = await db
        .select()
        .from(productVariants)
        .where(
          and(
            eq(productVariants.id, consultation.selectedVariantId),
            eq(productVariants.status, "active"),
          ),
        )
        .limit(1);
      if (variant) return variant;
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
      case "charge.succeeded": {
        // Some payment methods/flows deliver a charge event rather than (or in
        // addition to) a payment_intent event. Reconcile via the linked PI.
        const charge = event.data.object as Stripe.Charge;
        if (charge.payment_intent) {
          const piId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent.id;
          const pi = await this.stripe.paymentIntents.retrieve(piId);
          await this.handlePaymentSucceeded(pi);
        }
        break;
      }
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

  async confirmPayment(orderId: string, userId: string) {
    const [order] = await db
      .select({ id: orders.id, userId: orders.userId, status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) throw new BadRequestException("Order not found");
    if (order.userId !== userId) throw new BadRequestException("You are not authorized to confirm this order");

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .limit(1);

    if (!payment?.stripePaymentIntentId) {
      throw new BadRequestException("No payment found for this order");
    }

    const pi = await this.stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);

    if (pi.status === "succeeded") {
      // Finalize even if the webhook never arrived (delayed/lost). Idempotent.
      await this.handlePaymentSucceeded(pi);
    } else if (pi.status === "canceled" || pi.status === "requires_payment_method") {
      this.logger.log(`confirmPayment: order ${orderId} PI status ${pi.status} — not finalizing`);
    }

    const [updated] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    return { orderId, status: updated?.status ?? order.status };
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
    const alreadyFinalized =
      fromStatus === "paid" ||
      fromStatus === "processing" ||
      fromStatus === "partially_refunded" ||
      fromStatus === "refunded";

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

    // Only apply side effects on the first transition out of payment_pending so
    // that retries, or the webhook AND the client confirmation both arriving,
    // don't double-decrement stock, generate duplicate invoices, or send
    // duplicate confirmation emails.
    if (!alreadyFinalized) {
      await db.insert(orderStatusHistory).values({
        orderId,
        fromStatus,
        toStatus: "paid",
        note: "Payment confirmed via Stripe",
      });

      this.logger.log(`Order ${orderId} marked as paid`);

      await this.decrementInventory(orderId);
      await this.generateInvoiceAuto(orderId);
      await this.sendOrderConfirmationEmail(orderId, userId);
    } else {
      this.logger.log(`Order ${orderId} already finalized (${fromStatus}); skipping side effects`);
    }
  }

  private async decrementInventory(orderId: string) {
    try {
      const items = await db
        .select({
          variantId: orderItems.variantId,
          quantity: orderItems.quantity,
          isPrescriptionOnly: products.isPrescriptionOnly,
        })
        .from(orderItems)
        .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(eq(orderItems.orderId, orderId));

      // OTC items are decremented at payment; POM items are deducted at dispense.
      const otcItems = items.filter((item) => !item.isPrescriptionOnly);
      if (otcItems.length === 0) {
        this.logger.log(`Order ${orderId} contains only prescription items; inventory deduction deferred to pharmacist dispensing`);
        return;
      }

      await db.transaction(async (tx) => {
        for (const item of otcItems) {
          const [result] = await tx
            .update(inventory)
            .set({
              // Decrement both quantity AND reserved_quantity (convert reservation → actual deduction)
              quantity: sql`${inventory.quantity} - ${item.quantity}`,
              reservedQuantity: sql`GREATEST(${inventory.reservedQuantity} - ${item.quantity}, 0)`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(inventory.variantId, item.variantId),
                gte(inventory.quantity, item.quantity),
              ),
            )
            .returning({ id: inventory.id, quantity: inventory.quantity, lowStockThreshold: inventory.lowStockThreshold });

          if (!result) {
            throw new Error(`Insufficient stock for variant ${item.variantId}, requested ${item.quantity}`);
          }

          if (result.quantity <= result.lowStockThreshold) {
            this.logger.warn(`LOW STOCK: variant ${item.variantId} quantity=${result.quantity} threshold=${result.lowStockThreshold}`);
          }

          // Write payment_deduction movement
          await tx
            .insert(inventoryMovements)
            .values({
              variantId: item.variantId,
              delta: -item.quantity,
              quantityBefore: result.quantity + item.quantity,
              quantityAfter: result.quantity,
              reason: `Payment deduction for order ${orderId}`,
              sourceType: "payment_deduction",
              sourceId: orderId,
              actorId: null,
            })
            .onConflictDoNothing();
        }
      });
    } catch (err: unknown) {
      this.logger.error(`Failed to decrement inventory for order ${orderId}: ${(err as Error).message}. Inventory NOT decremented — manual review required.`);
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
          } catch (_e) {
            void _e;
          }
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
      const { key } = await this.storageService.uploadPrivateFile(pdfBuffer, filename, "application/pdf", "invoices");

      const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;

      await db.insert(invoices).values({
        orderId,
        invoiceNumber,
        pdfUrl: key,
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

    // Release inventory reservations so stock is available for other customers.
    try {
      const items = await db
        .select({ variantId: orderItems.variantId, quantity: orderItems.quantity })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      for (const item of items) {
        await db
          .update(inventory)
          .set({
            reservedQuantity: sql`GREATEST(${inventory.reservedQuantity} - ${item.quantity}, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(inventory.variantId, item.variantId));

        await db
          .insert(inventoryMovements)
          .values({
            variantId: item.variantId,
            delta: item.quantity, // positive = stock freed
            quantityBefore: 0, // approximate; reservation release doesn't change quantity
            quantityAfter: 0,
            reason: `Reservation released: payment failed for order ${orderId}`,
            sourceType: "reservation_release",
            sourceId: `fail:${orderId}`,
            actorId: null,
          })
          .onConflictDoNothing();
      }
    } catch (releaseErr: unknown) {
      this.logger.error(`Failed to release reservations for failed order ${orderId}: ${(releaseErr as Error).message}`);
    }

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
    userPermissions?: string[];
    userRoles?: string[];
  }) {
    const [order] = await db.select({ id: orders.id, status: orders.status }).from(orders).where(eq(orders.id, dto.orderId)).limit(1);
    if (!order) throw new BadRequestException("Order not found");

    const NON_REFUNDABLE_STATUSES = ["payment_pending", "payment_failed", "cancelled", "refunded"];
    if (NON_REFUNDABLE_STATUSES.includes(order.status)) {
      throw new BadRequestException(`Cannot refund order in "${order.status}" status.`);
    }

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, dto.orderId))
      .limit(1);

    if (!payment) throw new BadRequestException("No payment found for this order");

    // Integer minor units (pence) to avoid floating point imprecision
    const existingRefunds = await db
      .select({ amount: refunds.amount })
      .from(refunds)
      .where(eq(refunds.paymentId, payment.id));

    const totalRefundedPence = existingRefunds.reduce((sum, r) => sum + Math.round(Number(r.amount) * 100), 0);
    const paymentAmountPence = Math.round(Number(payment.amount) * 100);
    const remainingRefundablePence = paymentAmountPence - totalRefundedPence;

    if (remainingRefundablePence <= 0) {
      throw new BadRequestException("This order has already been fully refunded");
    }

    // Role/permission enforcement:
    // Users with orders:refund_partial only (e.g. Support) can only issue partial refunds (< remaining balance).
    const hasFullRefundPerm =
      dto.userPermissions?.includes("orders:refund") ||
      dto.userRoles?.includes("SuperAdmin") ||
      dto.userRoles?.includes("Admin");
    const hasPartialOnly =
      !hasFullRefundPerm &&
      (dto.userPermissions?.includes("orders:refund_partial") || dto.userRoles?.includes("Support"));

    if (hasPartialOnly) {
      if (!dto.amount) {
        throw new ForbiddenException(
          "Support role / partial-refund permission requires specifying an explicit refund amount less than the remaining balance.",
        );
      }
      const requestedPence = Math.round(dto.amount * 100);
      if (requestedPence >= remainingRefundablePence) {
        throw new ForbiddenException(
          "Users with partial-refund permission only cannot issue a full refund. Amount must be less than the remaining balance.",
        );
      }
    }

    const refundAmountPence = dto.amount ? Math.round(dto.amount * 100) : remainingRefundablePence;
    if (refundAmountPence > remainingRefundablePence) {
      throw new BadRequestException(
        `Refund amount £${(refundAmountPence / 100).toFixed(2)} exceeds remaining refundable balance of £${(remainingRefundablePence / 100).toFixed(2)}`
      );
    }
    if (refundAmountPence <= 0) {
      throw new BadRequestException("Refund amount must be greater than 0");
    }

    const stripeRefund = await this.stripe.refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      amount: refundAmountPence,
      reason: "requested_by_customer",
    });

    const refundAmountFormatted = (stripeRefund.amount / 100).toFixed(2);

    await db.insert(refunds).values({
      paymentId: payment.id,
      stripeRefundId: stripeRefund.id,
      amount: refundAmountFormatted,
      reason: dto.reason || null,
      status: stripeRefund.status ?? "succeeded",
    });

    const newTotalRefundedPence = totalRefundedPence + stripeRefund.amount;
    const isFullRefund = newTotalRefundedPence >= paymentAmountPence;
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
      note: dto.reason || (isFullRefund ? "Full refund processed via Stripe" : `Partial refund of £${refundAmountFormatted} processed via Stripe`),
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
      amount: refundAmountFormatted,
      isFullRefund,
      totalRefunded: (newTotalRefundedPence / 100).toFixed(2),
      remainingRefundable: ((paymentAmountPence - newTotalRefundedPence) / 100).toFixed(2),
    };
  }
}
