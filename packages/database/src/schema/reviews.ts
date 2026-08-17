import { pgTable, uuid, varchar, text, integer, boolean, timestamp, check, index } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { products } from "./catalog";
import { sql } from "drizzle-orm";

export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  title: varchar("title", { length: 255 }),
  body: text("body"),
  isVerified: boolean("is_verified").default(false),
  status: varchar("status", { length: 50 }).default("pending").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  check("rating_range", sql`${t.rating} >= 1 and ${t.rating} <= 5`),
  index("idx_reviews_product").on(t.productId),
  index("idx_reviews_user").on(t.userId),
  index("idx_reviews_status").on(t.status),
]);
