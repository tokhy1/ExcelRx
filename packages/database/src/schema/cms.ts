import {
  timestamp,
  uuid,
  varchar,
  text,
  integer,
  jsonb,
  boolean,
  pgTable,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

export const cmsPages = pgTable(
  "cms_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull().unique(),
    content: jsonb("content"),
    status: varchar("status", { length: 50 }).default("draft").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_cms_pages_slug").on(table.slug),
    statusIdx: index("idx_cms_pages_status").on(table.status),
  }),
);

export const cmsBlocks = pgTable(
  "cms_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => cmsPages.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 100 }).notNull(),
    data: jsonb("data"),
    orderIndex: integer("order_index").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    pageIdx: index("idx_cms_blocks_page_id").on(table.pageId),
    pageTypeOrderIdx: uniqueIndex("idx_cms_blocks_page_type_order").on(
      table.pageId,
      table.type,
      table.orderIndex,
    ),
  }),
);

export const cmsMenus = pgTable(
  "cms_menus",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    identifier: varchar("identifier", { length: 100 }).notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    identifierIdx: uniqueIndex("idx_cms_menus_identifier").on(table.identifier),
  }),
);

export const cmsMenuItems = pgTable(
  "cms_menu_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    menuId: uuid("menu_id")
      .notNull()
      .references(() => cmsMenus.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 255 }).notNull(),
    url: varchar("url", { length: 2048 }).notNull(),
    parentId: uuid("parent_id").references((): any => cmsMenuItems.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    menuIdx: index("idx_cms_menu_items_menu_id").on(table.menuId),
    menuUrlIdx: uniqueIndex("idx_cms_menu_items_menu_url").on(table.menuId, table.url),
  }),
);

export const cmsMedia = pgTable(
  "cms_media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    filename: varchar("filename", { length: 255 }).notNull(),
    url: varchar("url", { length: 2048 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }),
    sizeBytes: integer("size_bytes"),
    altText: varchar("alt_text", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    filenameIdx: index("idx_cms_media_filename").on(table.filename),
  }),
);

export const cmsVersions = pgTable(
  "cms_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => cmsPages.id, { onDelete: "cascade" }),
    content: jsonb("content"),
    publishedBy: uuid("published_by").references(() => users.id, { onDelete: "set null" }),
    versionNumber: integer("version_number").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    pageVersionIdx: index("idx_cms_versions_page_id").on(table.pageId),
  }),
);

export const seoMetadata = pgTable(
  "seo_metadata",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entityType: varchar("entity_type", { length: 50 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    title: varchar("title", { length: 255 }),
    description: text("description"),
    canonicalUrl: varchar("canonical_url", { length: 2048 }),
    ogImageUrl: varchar("og_image_url", { length: 2048 }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    entityIdx: uniqueIndex("idx_seo_metadata_entity").on(table.entityType, table.entityId),
  }),
);

export const blogCategories = pgTable(
  "blog_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_blog_categories_slug").on(table.slug),
  }),
);

export const blogPosts = pgTable(
  "blog_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull().unique(),
    content: jsonb("content"),
    excerpt: text("excerpt"),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => blogCategories.id, { onDelete: "set null" }),
    status: varchar("status", { length: 50 }).default("draft").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "date" }),
    readingTimeMinutes: integer("reading_time_minutes"),
    metadata: text("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_blog_posts_slug").on(table.slug),
    categoryIdx: index("idx_blog_posts_category_id").on(table.categoryId),
    statusIdx: index("idx_blog_posts_status").on(table.status),
  }),
);

export const blogTags = pgTable(
  "blog_tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    slugIdx: uniqueIndex("idx_blog_tags_slug").on(table.slug),
  }),
);

export const blogPostTags = pgTable(
  "blog_post_tags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => blogPosts.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => blogTags.id, { onDelete: "cascade" }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.postId, table.tagId] }),
  }),
);
