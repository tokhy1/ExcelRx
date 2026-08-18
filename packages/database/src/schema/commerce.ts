import {
  timestamp,
  uuid,
  varchar,
  text,
  integer,
  decimal,
  uniqueIndex,
  index,
  pgTable,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { consultations } from "./medical";
import { productVariants } from "./catalog";

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderNumber: varchar("order_number", { length: 50 }).notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    consultationId: uuid("consultation_id").references(() => consultations.id, {
      onDelete: "set null",
    }),
    status: varchar("status", { length: 50 }).default("pending").notNull(),
    subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
    shippingFee: decimal("shipping_fee", { precision: 10, scale: 2 }).default("0.00").notNull(),
    discountTotal: decimal("discount_total", { precision: 10, scale: 2 }).default("0.00").notNull(),
    vatTotal: decimal("vat_total", { precision: 10, scale: 2 }).default("0.00").notNull(),
    total: decimal("total", { precision: 10, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).default("GBP").notNull(),
    shippingAddress: text("shipping_address"),
    billingAddress: text("billing_address"),
    couponCode: varchar("coupon_code", { length: 50 }),
    metadata: text("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    orderNumberIdx: uniqueIndex("idx_orders_number").on(table.orderNumber),
    userIdIdx: index("idx_orders_user_id").on(table.userId),
    consultationIdx: index("idx_orders_consultation").on(table.consultationId),
    statusIdx: index("idx_orders_status").on(table.status),
  }),
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "restrict" }),
    productName: varchar("product_name", { length: 255 }).notNull(),
    variantName: varchar("variant_name", { length: 255 }),
    quantity: integer("quantity").default(1).notNull(),
    unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
    totalPrice: decimal("total_price", { precision: 10, scale: 2 }).notNull(),
    isPrescriptionOnly: integer("is_prescription_only").default(0),
    vatRate: decimal("vat_rate", { precision: 5, scale: 2 }).default("0.00"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    orderIdx: index("idx_order_items_order_id").on(table.orderId),
    variantIdx: index("idx_order_items_variant_id").on(table.variantId),
  }),
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: varchar("from_status", { length: 50 }),
    toStatus: varchar("to_status", { length: 50 }).notNull(),
    changedBy: uuid("changed_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    orderIdx: index("idx_osh_order_id").on(table.orderId),
  }),
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 255 }).notNull().unique(),
    stripeChargeId: varchar("stripe_charge_id", { length: 255 }),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).default("GBP").notNull(),
    status: varchar("status", { length: 50 }).default("requires_payment_method").notNull(),
    metadata: text("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    piIdx: uniqueIndex("idx_payments_pi").on(table.stripePaymentIntentId),
    orderIdx: index("idx_payments_order_id").on(table.orderId),
  }),
);

export const refunds = pgTable(
  "refunds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    stripeRefundId: varchar("stripe_refund_id", { length: 255 }).notNull().unique(),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    reason: text("reason"),
    status: varchar("status", { length: 50 }).default("succeeded").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    refundIdx: uniqueIndex("idx_refunds_stripe").on(table.stripeRefundId),
    paymentIdx: index("idx_refunds_payment_id").on(table.paymentId),
  }),
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: "cascade" }),
    invoiceNumber: varchar("invoice_number", { length: 100 }).notNull().unique(),
    pdfUrl: varchar("pdf_url", { length: 2048 }),
    issuedAt: timestamp("issued_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    invoiceNumberIdx: uniqueIndex("idx_invoices_number").on(table.invoiceNumber),
    orderIdx: uniqueIndex("idx_invoices_order").on(table.orderId),
  }),
);

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    type: varchar("type", { length: 20 }).notNull(),
    value: decimal("value", { precision: 10, scale: 2 }).notNull(),
    minOrder: decimal("min_order", { precision: 10, scale: 2 }).default("0.00"),
    maxUses: integer("max_uses"),
    currentUses: integer("current_uses").default(0).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    isActive: integer("is_active").default(1).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    codeIdx: uniqueIndex("idx_coupons_code").on(table.code),
  }),
);

export const couponUsage = pgTable(
  "coupon_usage",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    couponId: uuid("coupon_id")
      .notNull()
      .references(() => coupons.id, { onDelete: "cascade" }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    couponOrderIdx: uniqueIndex("idx_coupon_usage").on(table.couponId, table.orderId),
    couponUserIdx: uniqueIndex("idx_coupon_usage_coupon_user").on(table.couponId, table.userId),
    userIdx: index("idx_coupon_usage_user").on(table.userId),
  }),
);

export const processedWebhooks = pgTable(
  "processed_webhooks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    stripeEventId: varchar("stripe_event_id", { length: 255 }).notNull().unique(),
    eventType: varchar("event_type", { length: 100 }).notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    eventIdx: uniqueIndex("idx_webhooks_event").on(table.stripeEventId),
  }),
);
