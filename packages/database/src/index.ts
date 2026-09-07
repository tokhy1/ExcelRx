/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

export { db } from "./client";
export type { Database } from "./client";
export * as schema from "./schema/index";
export * from "./schema/auth";
export * from "./schema/rbac";
export * from "./schema/audit";
export * from "./schema/system";
export * from "./schema/catalog";
export * from "./schema/blog";
export * from "./schema/questionnaire";
export * from "./schema/medical";
export * from "./schema/commerce";
export * from "./schema/support";
export { AUDIT_ACTIONS } from "./schema/audit";
export type { AuditAction } from "./schema/audit";
export * from "./rbac-matrix";

export { eq, and, sql, isNull, gt, ne, asc, desc, inArray, or, like, ilike, gte, lte, count } from "drizzle-orm";