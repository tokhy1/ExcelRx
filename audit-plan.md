# ExcelRx — Production System Audit & Implementation Plan

> **Created:** 2026-08-17  
> **Updated:** 2026-08-18 (Implementation checkpoint)  
> **Purpose:** Deep audit findings + action-oriented fix plan for the next implementing agent.  
> **Scope:** Admin Dashboard, Stripe Payments, CMS, Questionnaire Engine, Prescriptions/Medical, Notifications, Support, Auth/Security.

---

## System Architecture Summary

| Layer | Tech | Key Files |
|-------|------|-----------|
| **Monorepo** | Turborepo + pnpm | `turbo.json`, `pnpm-workspace.yaml` |
| **API** | NestJS | `apps/api/src/` — modules: admin, auth, payments, orders, consultation, questionnaire, cms, catalog, settings, storage, email |
| **Web** | Next.js (App Router) | `apps/web/src/` — SSR pages + client `apiFetch` |
| **Admin** | Next.js (App Router) | `apps/admin/src/` — `(dashboard)/` route group |
| **Database** | PostgreSQL + Drizzle ORM | `packages/database/src/schema/` — auth, rbac, commerce, medical, questionnaire, cms, system |
| **Payments** | Stripe (test mode) | `apps/api/src/payments/payments.service.ts` |
| **Storage** | MinIO (S3-compat) | `apps/api/src/storage/storage.service.ts` |
| **Auth** | JWT + refresh rotation + CSRF + MFA TOTP | `apps/api/src/auth/` |
| **RBAC** | Deny-by-default PermissionsGuard | `apps/api/src/common/guards/permissions.guard.ts` |

### Key Conventions
- All DB schemas in `packages/database/src/schema/*.ts`
- Shared order state machine in `packages/utils/src/constants/order.constants.ts`
- Admin API client in `apps/admin/src/lib/api-client.ts` (uses `apiFetch` with silent refresh)
- Web API client in `apps/web/src/lib/api-client.ts` (same pattern)
- Auth state: `useSyncExternalStore`-based stores (no Zustand)
- Validation: Zod schemas in `apps/api/src/admin/dto/admin.dto.ts`
- RBAC: `@Roles(...)` and `@Permissions(...)` decorators on controller methods
- Global guards (in order): JwtAuthGuard → ThrottlerGuard → PermissionsGuard

---

## AUDIT FINDINGS (A1 – A23)

### Implementation Checkpoint — 2026-08-18

**Completed / verified so far:**
- A1 order status transition divergence fixed by removing the admin-local transition map and using shared `@excelrx/utils/client` exports.
- A2 admin order detail data was verified as already implemented through `AdminService.getOrderDetail()`.
- A4 OTC VAT rate corrected from 5% to 20%, and payment VAT calculation now reads validated admin settings with safe defaults.
- A5 admin route protection tightened to cookie-gate only the API-managed refresh token, with no-flash client RBAC redirects.
- A6 role escalation/self-role security hardened with tests.
- A9 CMS workspace documented as deferred and given a minimal build-safe shell.
- A11 consultation payment handoff verified and CTA copy aligned.
- A12 hard-delete FK safety added for categories and variants.
- A13 orphan SEO/CMS cleanup added for blog posts and CMS pages.
- A14 impersonation now creates real audited impersonated sessions and can stop/restore the original admin session.
- A15 coming-soon middleware now allows auth and verification routes.
- A16 questionnaire submission is transaction-wrapped.
- A17 prescriptions workflow implemented across API, consultation approval, and pharmacy admin dispensing UI.
- A19 product reviews are now connected through catalog endpoints, admin moderation, and product-page display.
- A22 coupon usage reservation is transaction-safe with atomic max-use enforcement and per-user uniqueness.
- Production typecheck blockers found during verification were fixed across API, admin, CMS, and web.

**New build finding added during implementation:**
- A23 production Next build environment hardening is needed. Root `.env.local` sets `NODE_ENV=development`, and Next configs load repo env files during build. This can force the wrong React render mode and caused the repeated `/404` / `/500` `<Html>` build failure during verification.

**Still open:** (none)

### A1: Order Status Transition Map Divergence 🔴 Critical

**Problem:** The order status transition map is duplicated in THREE places with DIFFERENT values:

| Location | File | Extra States |
|----------|------|-------------|
| **Canonical (API)** | `packages/utils/src/constants/order.constants.ts` | Has `pending`, `awaiting_review`, `approved`, `rejected` |
| **Admin frontend** | `apps/admin/src/lib/order.util.ts` | Missing `pending`, `awaiting_review`, `approved`, `rejected` |
| **Orders service** | `apps/api/src/orders/orders.service.ts` | Imports from `@excelrx/utils` ✅ |

The admin frontend has its own DIVERGENT copy that omits consultation-related states. If an order is in `awaiting_review` status, the admin UI will show zero valid transitions.

**Fix:**
- [x] **A1.1** — Delete `apps/admin/src/lib/order.util.ts` entirely
- [x] **A1.2** — Import `VALID_ORDER_TRANSITIONS`, `ORDER_STATUS_COLORS` from `@excelrx/utils/client` in all admin pages
- [x] **A1.3** — Add `formatCurrency` to `packages/utils/src/format.util.ts`
- [x] **A1.4** — Update `apps/admin/src/app/(dashboard)/orders/[id]/page.tsx` imports
- [x] **A1.5** — Update `apps/admin/src/app/(dashboard)/page.tsx` status color map

---

### A2: Admin `getOrderById` Returns Incomplete Data 🔴 Critical

**Problem:** `AdminService.getOrder()` (~line 360) returns raw order + items + history. The admin order detail page expects `user`, `invoice`, `payment`, and `refund` fields. The admin service does NOT join these. The user-facing `OrdersService.getOrderById()` DOES return payment, refund, and consultation — but with userId ownership check.

**Fix:**
- [x] **A2.1** — Add `user` join to `AdminService.getOrderDetail()`: LEFT JOIN users on `orders.userId`
- [x] **A2.2** — Add `payment` join: LEFT JOIN payments on `payments.orderId`
- [x] **A2.3** — Add `refund` join: LEFT JOIN refunds on `refunds.paymentId`
- [x] **A2.4** — Add `invoice` join: LEFT JOIN invoices on `invoices.orderId`
- [x] **A2.5** — Verify the admin `OrderDetail` interface matches response shape

**Files:** `apps/api/src/admin/admin.service.ts` → `getOrder()`, `apps/admin/src/app/(dashboard)/orders/[id]/page.tsx`

---

### A3: Support Tickets — Zombie Module 🟡 Medium

**Problem:** DB schema, admin service methods, and admin UI all exist. But NO user-facing endpoint exists for creating tickets, NO web app page for submitting tickets, and the admin detail modal expects `replies` — no replies table exists.

**Fix (Integrate — recommended, ~2hrs):**
- [x] **A3.1** — Create `support_ticket_replies` table in DB schema (`packages/database/src/schema/support.ts`)
- [x] **A3.2** — Create `POST /support-tickets` user-facing endpoint (`@RequireAuthOnly()`)
- [x] **A3.3** — Create `POST /support-tickets/:id/replies` endpoint (user + admin)
- [x] **A3.4** — Create `GET /support-tickets` user-facing endpoint (filtered by userId)
- [x] **A3.5** — Update `AdminService.getSupportTicket()` to JOIN and return replies
- [x] **A3.6** — Build web app `/account/support` page
- [x] **A3.7** — Add reply form to admin detail modal (added `POST /admin/support-tickets/:id/replies`)

**Files:** `packages/database/src/schema/support.ts`, `apps/api/src/support/` (service, controller, module), `apps/admin/src/admin.service.ts`, `apps/web/src/app/account/support/page.tsx`, `app.module.ts`

**Verification:** `pnpm --filter @excelrx/api typecheck` ✅ · `pnpm --filter @excelrx/web typecheck` ✅ · `pnpm --filter @excelrx/api test` (48 tests) ✅

---

### A4: VAT Rate Hardcoded Wrong 🟡 Medium

**Problem:** `payments.service.ts` line 27: `VAT_RATE_OTC = 5` — should be `20` for UK standard rate. The tasks.md says "20% OTC" but code uses 5%. Seed data uses `"20.00"`.

**Fix:**
- [x] **A4.1** — Change `VAT_RATE_OTC` to `20` in `payments.service.ts`
- [x] **A4.2** — Read VAT rate from `settings` table for future flexibility, with validated fallbacks.

**Verification:** Added VAT settings coverage in `apps/api/src/payments/payments.service.spec.ts`; `pnpm --filter @excelrx/api test -- payments.service.spec.ts` and `pnpm --filter @excelrx/api typecheck` pass.

**File:** `apps/api/src/payments/payments.service.ts` → line 27

---

### A5: Admin Middleware — Cookie-Only Check 🟡 Medium

**Problem:** Admin middleware only checks if `refresh_token` cookie exists — no role verification. A User with a session cookie can access admin routes briefly before client-side AuthGuard redirects. Real RBAC is in the API's PermissionsGuard, so this is defense-in-depth.

**Fix:**
- [x] **A5.1** — Consider JWT decode in middleware for edge-runtime role check
- [x] **A5.2** — Ensure `AuthGuard` component doesn't flash admin content before redirect

**File:** `apps/admin/src/middleware.ts`

**Implementation note:** Admin middleware receives only the opaque HttpOnly `refresh_token`, so role decoding is not possible at the edge without changing the auth model. Middleware now accepts only the API-managed refresh cookie; API RBAC remains authoritative, and `AuthGuard` synchronously blocks non-admin authenticated users before rendering dashboard children.

**Verification:** A5 static assertions + `pnpm --filter @excelrx/admin typecheck`

---

### A6: Role Escalation & Self-Assignment Security Gaps 🔴 Critical

**Problem:** `AdminService.updateUser()` allows setting roles via `UpdateUserSchema`. While some SuperAdmin checks exist in lines 531–547, updating user status still allowed non-SuperAdmins to suspend SuperAdmins (partially addressed in #27), and no explicit check prevents an Admin from assigning Doctor or Pharmacist credentials inappropriately without validation.

**Fix:**
- [x] **A6.1** — Ensure only SuperAdmin can assign or revoke `SuperAdmin` role
- [x] **A6.2** — Prevent self-role-modification (admin cannot change their own roles)
- [x] **A6.3** — Add audit log entry for all user role and status changes

**File:** `apps/api/src/admin/admin.service.ts` → `updateUser()`

---

### A7: Untyped DTOs (`dto: any`) on Update Operations 🟡 Medium

**Problem:** ~9 update methods in AdminService accept `dto: any`. Controllers pass `@Body() body` directly without Zod validation on PATCH routes.

**Fix:**
- [x] **A7.1** — Create Zod update schemas in `admin.dto.ts` (use `.partial()` of create schemas)
- [x] **A7.2** — Apply `ZodValidationPipe` to all PATCH endpoints in `admin.controller.ts`
- [x] **A7.3** — Replace `dto: any` with typed DTOs in service

**Files:** `admin.dto.ts`, `admin.controller.ts`, `admin.service.ts`

**Verification:** All 9 PATCH endpoints already had `ZodValidationPipe`; replaced all `dto: any` and inline types with typed DTOs in `AdminService`. Also eliminated `updateData: any`, `conditions: any[]`, and `as any` SQL casts. `pnpm --filter @excelrx/api typecheck` and `pnpm --filter @excelrx/api test` (48 tests) pass.

---

### A8: Inventory Decrement Race Condition 🟡 Medium

**Problem:** `payments.service.ts` `decrementInventory()` (~line 488) does individual UPDATE statements in a loop. Under concurrent load, two orders could both pass the `gte` check before either decrements. Also silently logs warning on insufficient stock instead of alerting.

**Fix:**
- [x] **A8.1** — Wrap in `db.transaction()` with atomic decrement (CTE or FOR UPDATE)
- [x] **A8.2** — Add low-stock notification when quantity drops below threshold

**File:** `apps/api/src/payments/payments.service.ts` → `decrementInventory()`

**Verification:** Inventory decrements now wrapped in `db.transaction()` for all-or-nothing atomicity. Insufficient stock throws to trigger rollback. Low-stock warnings logged when quantity drops below threshold. `pnpm --filter @excelrx/api typecheck` and `pnpm --filter @excelrx/api test` (48 tests) pass.

---

### A9: Dead CMS App (Payload CMS Stub) 🟢 Low

**Problem:** `apps/cms/src/` has `payload.config.ts` and `collections/` but is never referenced. All CMS uses custom Drizzle schema.

**Fix:**
- [x] **A9.1** — Remove `apps/cms/` directory or add README explaining it's deferred

---

### A10: Missing User Dashboard Pages 🔴 Critical

**Problem:** Per tasks.md, User Dashboard is NOT built. Web app has `/account` (profile) but NO order history, consultation history, invoice download, or address management pages. API endpoints exist.

**Fix:**
- [x] **A10.1** — Build `/account/orders` page
- [x] **A10.2** — Build `/account/orders/[id]` page with invoice download
- [x] **A10.3** — Build `/account/consultations` page
- [x] **A10.4** — Build `/account/consultations/[id]` page
- [x] **A10.5** — Build `/account/addresses` page
- [x] **A10.6** — Add account section layout with sidebar/tabs

**Files:** `apps/web/src/app/account/layout.tsx`, `orders/page.tsx`, `orders/[id]/page.tsx`, `consultations/page.tsx`, `consultations/[id]/page.tsx`, `addresses/page.tsx`

**Backend additions:** Added user-facing address CRUD endpoints to `auth.controller.ts` and `auth.service.ts` (GET/POST/PATCH/DELETE `/auth/me/addresses`).

**Verification:** `pnpm --filter @excelrx/api typecheck` ✅ · `pnpm --filter @excelrx/web typecheck` ✅

---

### A11: Consultation-to-Payment Flow Gap 🟡 Medium

**Problem:** No UI link from approved consultation to checkout. The checkout page accepts `consultationId` query param, but the web consultation page doesn't show a "Proceed to Payment" button when status is `approved`.

**Fix:**
- [x] **A11.1** — Add "Proceed to Payment →" button on consultation page when status is `approved`
- [x] **A11.2** — Link to `/checkout?consultationId={id}`

**File:** `apps/web/src/app/consultations/page.tsx`

**Verification:** A11 static CTA/link assertion + `pnpm --filter @excelrx/web typecheck`

---

### A12: Hard Deletes Without FK Checks 🟡 Medium

**Problem:** `deleteCategory()` hard-deletes without checking for products, child categories, or treatments. `deleteVariant()` hard-deletes without checking order_items references.

**Fix:**
- [x] **A12.1** — Check for products before deleting category
- [x] **A12.2** — Check for child categories before deleting category
- [x] **A12.3** — Check for order_items before deleting variant
- [x] **A12.4** — Check for treatments before deleting category

**File:** `apps/api/src/admin/admin.service.ts` → `deleteCategory()`, `deleteVariant()`

**Verification:** `pnpm --filter @excelrx/api test -- admin.service.spec.ts`

---

### A13: Orphaned SEO Metadata on Delete 🟢 Low

**Problem:** `deleteBlogPost()` doesn't delete associated `seoMetadata`. `deleteCmsPage()` doesn't clean up `seoMetadata`, `cmsVersions`, or `cmsBlocks`.

**Fix:**
- [x] **A13.1** — Delete seoMetadata in `deleteBlogPost()`
- [x] **A13.2** — Delete seoMetadata, cmsVersions, cmsBlocks in `deleteCmsPage()`

**File:** `apps/api/src/admin/admin.service.ts`

**Verification:** `pnpm --filter @excelrx/api test -- admin.service.spec.ts`

---

### A14: Impersonation Missing Audit Log 🟡 Medium

**Problem:** `impersonateUser()` creates tokens but doesn't write audit log, doesn't mark session as impersonated, and has no server-side end-impersonation endpoint.

**Fix:**
- [x] **A14.1** — Add audit log entry: action `"user.impersonate"`
- [x] **A14.2** — Add `isImpersonated` flag to session/JWT
- [x] **A14.3** — Add `POST /admin/users/:id/stop-impersonation` endpoint
- [x] **A14.4** — Return real impersonation access/refresh tokens instead of empty strings

**File:** `apps/api/src/admin/admin.service.ts` → `impersonateUser()`

**Verification:** `pnpm --filter @excelrx/api test -- admin.service.spec.ts`

---

### A15: Coming-Soon Mode Blocks Auth Routes 🟢 Low

**Problem:** When `FEATURE_PUBLIC_LAUNCH=false`, web middleware redirects ALL non-root routes to `/`, including `/login`, `/register`, etc.

**Fix:**
- [x] **A15.1** — Add auth routes to `allowedDuringComingSoon` list

**File:** `apps/web/src/middleware.ts`

**Verification:** auth-route allowlist assertion + `pnpm --filter @excelrx/web typecheck`

---

### A16: Questionnaire Submission Lacks Transaction Wrapping 🟡 Medium

**Problem:** In `QuestionnaireService.submitAnswers()` (`apps/api/src/questionnaire/questionnaire.service.ts`), answers and audit records are inserted inside a `for...of` loop without `db.transaction(...)`. If an error occurs halfway, partial responses remain in DB.

**Fix:**
- [x] **A16.1** — Wrap questionnaire answer insertion and consultation status update inside `db.transaction(async (tx) => { ... })`.

**File:** `apps/api/src/questionnaire/questionnaire.service.ts` → `submitAnswers()`

---

### A17: Prescriptions Workflow Disconnected from API & UI 🔴 Critical

**Problem:** The `prescriptions` table exists in `packages/database/src/schema/medical.ts`, but there are NO NestJS API endpoints or service methods to issue, view, or dispense prescriptions. When a Doctor approves a consultation, no prescription record is generated. Pharmacists have no API or UI to mark prescriptions as dispensed.

**Fix:**
- [x] **A17.1** — Auto-create a `prescriptions` row when Doctor approves consultation in `ConsultationService.review()`.
- [x] **A17.2** — Create `GET /prescriptions` and `GET /prescriptions/:id` endpoints for prescribers, dispensers, and patients.
- [x] **A17.3** — Create `PATCH /prescriptions/:id/dispense` endpoint for Pharmacists.
- [x] **A17.4** — Wire Admin Pharmacy Queue UI (`apps/admin/src/app/(dashboard)/pharmacy/`) to call the dispense endpoint.

**Files:** `consultation.service.ts`, `medical.ts`, `apps/admin/src/app/(dashboard)/pharmacy/`

---

### A18: Patient Medical History Endpoints & UI Missing 🟡 Medium

**Problem:** The `medicalHistory` DB table exists (allergies, pre-existing conditions, current medications), but there are no API endpoints (`GET/PATCH /users/me/medical-history`) for users to populate it, nor is it shown to Doctors during consultation review.

**Fix:**
- [x] **A18.1** — Add `GET /users/me/medical-history` and `PATCH /users/me/medical-history` in `UsersController`.
- [x] **A18.2** — Include `medicalHistory` object in `ConsultationService.getById()` for Doctor review.
- [x] **A18.3** — Build `/account/medical-history` page in the Web app.

**Files:** `auth.controller.ts`, `auth.service.ts`, `consultation.service.ts`, `apps/web/src/app/account/medical-history/page.tsx`

**Verification:** `pnpm --filter @excelrx/api typecheck` ✅ · `pnpm --filter @excelrx/web typecheck` ✅

---

### A19: Product Reviews & Ratings Subsystem Disconnected 🟢 Low

**Problem:** The `reviews` table (`packages/database/src/schema/system.ts`) and Admin UI (`/admin/reviews`) exist, but there are no user endpoints to submit reviews or fetch approved reviews on product detail pages.

**Fix:**
- [x] **A19.1** — Create `POST /catalog/products/:id/reviews` (authenticated) and `GET /catalog/products/:id/reviews` (public).
- [x] **A19.2** — Create Admin moderation endpoints (`PATCH /admin/reviews/:id/status`, with existing `PATCH /admin/reviews/:id` kept for compatibility).
- [x] **A19.3** — Display customer reviews and average rating on Web product pages.

**Verification:** Added `apps/api/src/catalog/catalog.service.spec.ts`; `pnpm --filter @excelrx/api test -- catalog.service.spec.ts`, `pnpm --filter @excelrx/api test`, `pnpm --filter @excelrx/api typecheck`, and `pnpm --filter @excelrx/web typecheck` pass.

---

### A20: System Notifications Subsystem Missing 🟡 Medium

**Problem:** `notifications` and `notificationPreferences` DB tables exist, but no notification service or endpoints exist to alert users of order status updates, consultation approvals, or prescription dispatches.

**Fix:**
- [x] **A20.1** — Create `NotificationService` to log in-app notifications on key lifecycle events.
- [x] **A20.2** — Add `GET /notifications` and `PATCH /notifications/:id/read` endpoints.
- [x] **A20.3** — Add `GET/PATCH /users/me/notification-preferences` endpoints.

**Files:** `apps/api/src/notifications/` (service, controller, module), `packages/database/src/schema/system.ts` (notifications + notificationPreferences tables), `app.module.ts`

**Verification:** `pnpm --filter @excelrx/api typecheck` ✅ · `pnpm --filter @excelrx/api test` (48 tests) ✅

---

### A21: Inconsistent Audit Logging Coverage 🟡 Medium

**Problem:** `auditLogs` are recorded for inventory updates and user roles, but admin mutations for products, categories, treatments, coupons, CMS pages, feature flags, and refunds DO NOT emit `auditLogs` entries (violating MHRA / UK GDPR audit requirement).

**Fix:**
- [x] **A21.1** — Add `auditLogs` emission to all mutating methods in `AdminService` and `PaymentsService` (for refunds).

**Files:** `admin.service.ts`, `payments.service.ts`

**Verification:** Added 35+ new `AUDIT_ACTIONS` constants. All mutating controller methods now pass `@CurrentUser()` to service methods. Every create/update/delete in AdminService logs audit entries with actor, action, entity, and data. Refund creation in PaymentsService also logs. `pnpm --filter @excelrx/api typecheck` and `pnpm --filter @excelrx/api test` (48 tests) pass.

---

### A22: Coupon Code Usage & Expiry Enforcement Gaps 🟡 Medium

**Problem:** Coupon validation in `PaymentsService.createPaymentIntent` checks code validity initially, but `recordCouponUsage` happens asynchronously on webhook success. If a coupon expires or hits `maxUses` concurrently during checkout, over-usage can occur.

**Fix:**
- [x] **A22.1** — Validate `expiresAt`, `isActive`, and `maxUses > currentUses` atomically when creating PaymentIntent.
- [x] **A22.2** — Handle coupon reservation or atomic check-and-increment.

**Implementation note:** Coupon usage is now reserved during order/PaymentIntent creation by atomically incrementing `coupons.currentUses` inside the order transaction and inserting `coupon_usage`; webhook processing remains idempotent because existing order usage is detected.

**Verification:** `pnpm --filter @excelrx/api test -- payments.service.spec.ts`; `pnpm --filter @excelrx/api typecheck`; `pnpm --filter @excelrx/api test`

---

### A23: Next Production Build Loads Development `NODE_ENV` 🟡 Medium

**Problem:** Root `.env.local` includes `NODE_ENV="development"`. The Next app configs manually load repo env files during `next build`; if `NODE_ENV` from `.env.local` overrides the build runtime, React/Next can use development server rendering during production export. During verification this caused repeated generated status-page failures: `<Html> should not be imported outside of pages/_document` while prerendering `/404` and `/500`.

**Fix:**
- [x] **A23.1** — Preserve the real runtime `NODE_ENV` in `apps/web/next.config.ts` after loading repo env files.
- [x] **A23.2** — Apply the same env-preservation guard in `apps/admin/next.config.ts`.
- [x] **A23.3** — Restore intended web standalone output if production deployment still requires it.
- [x] **A23.4** — Re-run `pnpm --filter @excelrx/web build`, then full `pnpm build`.

**Files:** `apps/web/next.config.ts`, `apps/admin/next.config.ts`

**Verification:** Both `pnpm --filter @excelrx/web build` and full `pnpm build` (8 tasks, 7m15s) pass cleanly. Added conditional standalone output (`process.platform === "win32" && process.env.CI !== "true" ? undefined : "standalone"`) to work around Windows pnpm symlink permission limitations while preserving standalone output in CI/Linux.

---

## IMPLEMENTATION PRIORITY ORDER

### Phase 1: Critical Fixes (Do First) — ~4.5 hrs

| # | Finding | Task IDs | Est. | Focus |
|---|---------|----------|------|-------|
| 1 | A1 — Order transition map divergence | A1.1–A1.5 | 30m | Order state machine consistency |
| 2 | A6 — Role escalation security | A6.1–A6.3 | 30m | Authorization hardening |
| 3 | A4 — VAT rate wrong | A4.1–A4.2 | 15m | Financial calculation fix |
| 4 | A2 — Admin order detail incomplete | A2.1–A2.5 | 1h | Admin data joins |
| 5 | A17 — Prescriptions workflow missing | A17.1–A17.4 | 2h | Medical compliance & dispensing |

### Phase 2: Data Integrity & Security — ~8 hrs

| # | Finding | Task IDs | Est. | Focus |
|---|---------|----------|------|-------|
| 6 | A7 — Untyped DTOs | A7.1–A7.3 | 2h | Input validation |
| 7 | A12 — Delete without FK checks | A12.1–A12.3 | 1h | DB integrity |
| 8 | A8 — Inventory race condition | A8.1–A8.2 | 45m | Concurrency protection |
| 9 | A16 — Questionnaire transaction wrapping | A16.1 | 30m | DB consistency |
| 10 | A21 — Comprehensive audit logging | A21.1 | 1.5h | Compliance logging |
| 11 | A22 — Coupon atomic validation | A22.1–A22.2 | 45m | Financial risk |
| 12 | A13 — Orphaned SEO metadata | A13.1–A13.2 | 30m | Cleanup |
| 13 | A14 — Impersonation audit | A14.1–A14.3 | 45m | Security audit |
| 14 | A5 — Admin middleware | A5.1–A5.2 | 30m | Middleware defense |
| 15 | A23 — Next production build env hardening | A23.1–A23.4 | 30m | Build reliability |

### Phase 3: Feature Completion — ~12 hrs

| # | Finding | Task IDs | Est. | Focus |
|---|---------|----------|------|-------|
| 16 | A10 — User dashboard pages | A10.1–A10.6 | 4h | Patient UX |
| 17 | A3 — Support tickets integration | A3.1–A3.7 | 2h | Support workflow |
| 18 | A18 — Medical history endpoints & UI | A18.1–A18.3 | 2h | Patient health record |
| 19 | A20 — Notifications subsystem | A20.1–A20.3 | 2h | Alerts & preferences |
| 20 | A11 — Consultation-to-payment link | A11.1–A11.2 | 1h | Checkout flow |
| 21 | A19 — Product reviews & ratings | A19.1–A19.3 | 1h | Catalog engagement |
| 22 | A15 — Coming-soon auth routes | A15.1 | 15m | Routing fix |
| 23 | A9 — Remove dead CMS app | A9.1 | 15m | Repo cleanup |

**Total: ~25 hours across 23 findings & 72 sub-tasks**

---

## DEFINITION OF DONE

Every task is complete only when:
1. ✅ Zero TypeScript errors
2. ✅ Zod validation on all inputs (client + server)
3. ✅ Server-side authorization enforced (not just UI hiding)
4. ✅ Error/loading/empty states handled in UI
5. ✅ Existing tests still pass
6. ✅ No `any` types introduced
7. ✅ Existing comments/docstrings preserved

---

## KEY FILE REFERENCE

| Purpose | Path |
|---------|------|
| DB schemas | `packages/database/src/schema/{auth,rbac,commerce,medical,questionnaire,cms,system}.ts` |
| Admin API service | `apps/api/src/admin/admin.service.ts` |
| Admin API controller | `apps/api/src/admin/admin.controller.ts` |
| Admin DTOs | `apps/api/src/admin/dto/admin.dto.ts` |
| Payments service | `apps/api/src/payments/payments.service.ts` |
| Orders service | `apps/api/src/orders/orders.service.ts` |
| Consultation service | `apps/api/src/consultation/consultation.service.ts` |
| Questionnaire service | `apps/api/src/questionnaire/questionnaire.service.ts` |
| Auth guards | `apps/api/src/common/guards/{jwt-auth,permissions}.guard.ts` |
| Permission decorators | `apps/api/src/common/decorators/permissions.decorator.ts` |
| Admin frontend API client | `apps/admin/src/lib/api-client.ts` |
| Web API client | `apps/web/src/lib/api-client.ts` |
| Order constants (canonical) | `packages/utils/src/constants/order.constants.ts` |
| Seed data | `packages/database/src/seed-dev.ts` |

### Running Locally
```bash
docker compose -f docker/docker-compose.dev.yml up -d
pnpm install
pnpm db:migrate
pnpm db:seed-dev
pnpm dev
```

### Test Credentials
- SuperAdmin: `admin@excelrx.com` / `admin123`
- Admin: `testadmin@excelrx.com` / `Admin123!@#`
- Doctor: `dr.smith@excelrx.com` / `Doc123!@#`
- Pharmacist: `pharm.davis@excelrx.com` / `Pharm123!@#`
- Customer: `customer1@example.com` / `Pass123!@#`
