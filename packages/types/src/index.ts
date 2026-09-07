/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

export const TYPES_PACKAGE = "@excelrx/types" as const;

export * from "./auth/password.schema";
export * from "./auth/register.dto";
export * from "./auth/login.dto";
export * from "./auth/token.dto";
export * from "./auth/mfa.dto";
export * from "./auth/update-profile.dto";
export * from "./catalog/catalog.schema";
export * from "./blog/blog.schema";
export * from "./admin/admin.schema";
export * from "./address/address.schema";