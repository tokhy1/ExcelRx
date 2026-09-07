/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

/**
 * ExcelRx — Unified RBAC Permission Matrix
 *
 * Single source of truth for roles, permissions, and role→permission mappings.
 * Consumed by BOTH `seed-dev.ts` and `seed-prod.ts` to eliminate dev/prod drift.
 *
 * Decision log (from remediation-implementation-plan.md):
 *   - SuperAdmin holds ALL permissions explicitly (no implicit wildcard).
 *   - Support role gets `orders:refund_partial` only (NOT `orders:refund`).
 *   - Pharmacist gains `products:manage` (aligns DB grants, seeds, and admin UI).
 *   - Doctor-only clinical review (Admin loses consultations:review/approve/reject/request_info).
 *   - Admin/SuperAdmin only for `orders:manage_status` (Doctor/Pharmacist removed).
 *   - `feature_flags:read` restricted to SuperAdmin only.
 *   - `users:impersonate` added as a new SuperAdmin-only permission.
 */

export type RoleName = "SuperAdmin" | "Admin" | "Doctor" | "Pharmacist" | "Support" | "User";

export type Resource =
  | "system"
  | "users"
  | "medical"
  | "consultations"
  | "prescriptions"
  | "treatments"
  | "products"
  | "categories"
  | "inventory"
  | "orders"
  | "support"
  | "waitlist"
  | "cms"
  | "audit"
  | "feature_flags"
  | "settings";

export interface RoleSeedEntry {
  name: RoleName;
  description: string;
}

export interface PermissionEntry {
  resource: Resource;
  action: string;
  description: string;
  roles: RoleName[];
}

// ─── Role definitions ─────────────────────────────────────────────────────────

export const ROLE_SEED: RoleSeedEntry[] = [
  {
    name: "SuperAdmin",
    description: "Full system control including feature flags, system config, and impersonation",
  },
  {
    name: "Admin",
    description: "Manage users/roles, orders, refunds, CMS, audit logs",
  },
  {
    name: "Doctor",
    description:
      "View medical history, review & approve consultations, approve prescriptions, view orders",
  },
  {
    name: "Pharmacist",
    description:
      "View limited medical history, mark prescriptions as dispensed, manage inventory & dispensary catalog",
  },
  {
    name: "Support",
    description: "View orders, issue partial refunds, manage customer support tickets",
  },
  {
    name: "User",
    description: "Self-service: own orders, own consultations, own medical history (read-only)",
  },
];

// ─── Permission matrix ────────────────────────────────────────────────────────

/**
 * Full RBAC Permission Matrix (approved 2026):
 *
 * | Permission                        | SuperAdmin | Admin | Doctor | Pharmacist | Support | User |
 * |-----------------------------------|-----------|-------|--------|------------|---------|------|
 * | system:manage_config              | ✅        | ❌    | ❌     | ❌        | ❌      | ❌   |
 * | system:read                       | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | users:read                        | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | users:manage                      | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | users:assign_roles                | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | users:impersonate                 | ✅        | ❌    | ❌     | ❌        | ❌      | ❌   |
 * | users:read_self                   | ✅        | ✅    | ✅     | ✅        | ✅      | ✅   |
 * | users:update_self                 | ✅        | ✅    | ✅     | ✅        | ✅      | ✅   |
 * | medical:read                      | ✅        | ❌    | ✅     | ❌        | ❌      | ❌   |
 * | medical:read_limited              | ❌        | ❌    | ❌     | ✅        | ❌      | ❌   |
 * | medical:read_self                 | ❌        | ❌    | ❌     | ❌        | ❌      | ✅   |
 * | consultations:create              | ❌        | ❌    | ❌     | ❌        | ❌      | ✅   |
 * | consultations:read_self           | ❌        | ❌    | ❌     | ❌        | ❌      | ✅   |
 * | consultations:read                | ✅        | ✅    | ✅     | ❌        | ❌      | ❌   |
 * | consultations:review              | ✅        | ❌    | ✅     | ❌        | ❌      | ❌   |
 * | consultations:approve             | ✅        | ❌    | ✅     | ❌        | ❌      | ❌   |
 * | consultations:reject              | ✅        | ❌    | ✅     | ❌        | ❌      | ❌   |
 * | consultations:request_info        | ✅        | ❌    | ✅     | ❌        | ❌      | ❌   |
 * | prescriptions:read                | ✅        | ✅    | ✅     | ✅        | ✅      | ❌   |
 * | prescriptions:approve             | ✅        | ❌    | ✅     | ❌        | ❌      | ❌   |
 * | prescriptions:dispense            | ✅        | ❌    | ❌     | ✅        | ❌      | ❌   |
 * | treatments:read                   | ✅        | ✅    | ✅     | ✅        | ✅      | ✅   |
 * | treatments:manage                 | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | products:read                     | ✅        | ✅    | ✅     | ✅        | ✅      | ✅   |
 * | products:manage                   | ✅        | ✅    | ❌     | ✅        | ❌      | ❌   |
 * | categories:read                   | ✅        | ✅    | ✅     | ✅        | ✅      | ✅   |
 * | categories:manage                 | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | inventory:read                    | ✅        | ✅    | ❌     | ✅        | ❌      | ❌   |
 * | inventory:manage                  | ✅        | ✅    | ❌     | ✅        | ❌      | ❌   |
 * | orders:read                       | ✅        | ✅    | ✅     | ✅        | ✅      | ❌   |
 * | orders:read_self                  | ❌        | ❌    | ❌     | ❌        | ❌      | ✅   |
 * | orders:manage_status              | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | orders:export                     | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | orders:refund                     | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | orders:refund_partial             | ✅        | ✅    | ❌     | ❌        | ✅      | ❌   |
 * | support:read                      | ✅        | ✅    | ❌     | ❌        | ✅      | ❌   |
 * | support:manage                    | ✅        | ✅    | ❌     | ❌        | ✅      | ❌   |
 * | waitlist:read                     | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | waitlist:export                   | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | cms:read                          | ✅        | ✅    | ✅     | ✅        | ✅      | ✅   |
 * | cms:manage                        | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | audit:read                        | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | feature_flags:read                | ✅        | ❌    | ❌     | ❌        | ❌      | ❌   |
 * | feature_flags:manage              | ✅        | ❌    | ❌     | ❌        | ❌      | ❌   |
 * | settings:read                     | ✅        | ✅    | ❌     | ❌        | ❌      | ❌   |
 * | settings:update                   | ✅        | ❌    | ❌     | ❌        | ❌      | ❌   |
 */
export const PERMISSION_MATRIX: PermissionEntry[] = [
  // ── System config ─────────────────────────────────────────────────────────
  {
    resource: "system",
    action: "manage_config",
    description: "Manage system configuration",
    roles: ["SuperAdmin"],
  },
  {
    resource: "system",
    action: "read",
    description: "Read system configuration",
    roles: ["SuperAdmin", "Admin"],
  },

  // ── Users & roles management ──────────────────────────────────────────────
  {
    resource: "users",
    action: "read",
    description: "View all users",
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "users",
    action: "manage",
    description: "Create/update/delete users",
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "users",
    action: "assign_roles",
    description: "Assign roles to users",
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "users",
    action: "impersonate",
    description: "Impersonate another user for support/debugging (SuperAdmin only)",
    roles: ["SuperAdmin"],
  },
  {
    resource: "users",
    action: "read_self",
    description: "View own profile",
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"],
  },
  {
    resource: "users",
    action: "update_self",
    description: "Update own profile",
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"],
  },

  // ── Medical history ───────────────────────────────────────────────────────
  {
    resource: "medical",
    action: "read",
    description: "View all patients' full medical history",
    roles: ["SuperAdmin", "Doctor"],
  },
  {
    resource: "medical",
    action: "read_limited",
    description: "View limited medical history (active prescriptions only)",
    roles: ["Pharmacist"],
  },
  {
    resource: "medical",
    action: "read_self",
    description: "View own medical history (read-only)",
    roles: ["User"],
  },

  // ── Consultations ──────────────────────────────────────────────────────────
  {
    resource: "consultations",
    action: "create",
    description: "Create a consultation",
    roles: ["User"],
  },
  {
    resource: "consultations",
    action: "read_self",
    description: "View own consultations",
    roles: ["User"],
  },
  {
    resource: "consultations",
    action: "read",
    description: "View all consultations (clinical/admin queue)",
    roles: ["SuperAdmin", "Admin", "Doctor"],
  },
  // Clinical review actions: Doctor + SuperAdmin break-glass only
  {
    resource: "consultations",
    action: "review",
    description: "Review and assess a consultation",
    roles: ["SuperAdmin", "Doctor"],
  },
  {
    resource: "consultations",
    action: "approve",
    description: "Approve a consultation and issue prescription",
    roles: ["SuperAdmin", "Doctor"],
  },
  {
    resource: "consultations",
    action: "reject",
    description: "Reject a consultation with clinical reason",
    roles: ["SuperAdmin", "Doctor"],
  },
  {
    resource: "consultations",
    action: "request_info",
    description: "Request more information from patient",
    roles: ["SuperAdmin", "Doctor"],
  },

  // ── Prescriptions ──────────────────────────────────────────────────────────
  {
    resource: "prescriptions",
    action: "read",
    description: "View prescriptions",
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"],
  },
  {
    resource: "prescriptions",
    action: "approve",
    description: "Approve prescriptions",
    roles: ["SuperAdmin", "Doctor"],
  },
  {
    resource: "prescriptions",
    action: "dispense",
    description: "Mark prescription as dispensed",
    roles: ["SuperAdmin", "Pharmacist"],
  },

  // ── Treatments catalog ────────────────────────────────────────────────────
  {
    resource: "treatments",
    action: "read",
    description: "View treatments catalog",
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"],
  },
  {
    resource: "treatments",
    action: "manage",
    description: "Create/update/delete treatments",
    roles: ["SuperAdmin", "Admin"],
  },

  // ── Products catalog ──────────────────────────────────────────────────────
  {
    resource: "products",
    action: "read",
    description: "View products catalog",
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"],
  },
  {
    resource: "products",
    action: "manage",
    description: "Create/edit/archive products & variants",
    // Pharmacist intentionally gains products:manage per approved decision
    roles: ["SuperAdmin", "Admin", "Pharmacist"],
  },

  // ── Categories ────────────────────────────────────────────────────────────
  {
    resource: "categories",
    action: "read",
    description: "View categories",
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"],
  },
  {
    resource: "categories",
    action: "manage",
    description: "Create/update/delete categories",
    roles: ["SuperAdmin", "Admin"],
  },

  // ── Inventory ─────────────────────────────────────────────────────────────
  {
    resource: "inventory",
    action: "read",
    description: "View stock levels and low-stock alerts",
    roles: ["SuperAdmin", "Admin", "Pharmacist"],
  },
  {
    resource: "inventory",
    action: "manage",
    description: "Adjust stock levels and thresholds",
    roles: ["SuperAdmin", "Admin", "Pharmacist"],
  },

  // ── Orders ────────────────────────────────────────────────────────────────
  {
    resource: "orders",
    action: "read",
    description: "View all orders",
    // Admin/SuperAdmin/Doctor/Pharmacist/Support can all read orders
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"],
  },
  {
    resource: "orders",
    action: "read_self",
    description: "View own orders",
    roles: ["User"],
  },
  {
    resource: "orders",
    action: "manage_status",
    description: "Update order status",
    // Doctor and Pharmacist intentionally removed per approved decision
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "orders",
    action: "export",
    description: "Export orders to CSV",
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "orders",
    action: "refund",
    description: "Issue full refunds",
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "orders",
    action: "refund_partial",
    description: "Issue partial refunds (Support: partial only; Admin/SuperAdmin: any amount)",
    roles: ["SuperAdmin", "Admin", "Support"],
  },

  // ── Support tickets ───────────────────────────────────────────────────────
  {
    resource: "support",
    action: "read",
    description: "View support ticket queue",
    roles: ["SuperAdmin", "Admin", "Support"],
  },
  {
    resource: "support",
    action: "manage",
    description: "Reply to and resolve support tickets",
    roles: ["SuperAdmin", "Admin", "Support"],
  },

  // ── Waitlist ──────────────────────────────────────────────────────────────
  {
    resource: "waitlist",
    action: "read",
    description: "View early-access waitlist",
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "waitlist",
    action: "export",
    description: "Export waitlist to CSV",
    roles: ["SuperAdmin", "Admin"],
  },

  // ── CMS / Blog ────────────────────────────────────────────────────────────
  {
    resource: "cms",
    action: "read",
    description: "View CMS content",
    roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support", "User"],
  },
  {
    resource: "cms",
    action: "manage",
    description: "Create/edit/delete CMS content",
    roles: ["SuperAdmin", "Admin"],
  },

  // ── Audit logs ────────────────────────────────────────────────────────────
  {
    resource: "audit",
    action: "read",
    description: "View audit logs",
    roles: ["SuperAdmin", "Admin"],
  },

  // ── Feature flags ─────────────────────────────────────────────────────────
  // SuperAdmin only per approved decision (Admin loses flag read)
  {
    resource: "feature_flags",
    action: "read",
    description: "View feature flags",
    roles: ["SuperAdmin"],
  },
  {
    resource: "feature_flags",
    action: "manage",
    description: "Create/update/delete feature flags",
    roles: ["SuperAdmin"],
  },

  // ── Settings ──────────────────────────────────────────────────────────────
  {
    resource: "settings",
    action: "read",
    description: "View system settings",
    roles: ["SuperAdmin", "Admin"],
  },
  {
    resource: "settings",
    action: "update",
    description: "Update system settings",
    roles: ["SuperAdmin"],
  },
];
