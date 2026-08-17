# ExcelRx — Production System Audit & Implementation Plan

> **Created:** 2026-08-17  
> **Updated:** 2026-08-17 (Deep System-Wide Re-Audit)  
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

## AUDIT FINDINGS (A1 – A22)

### A1: Order Status Transition Map Divergence 🔴 Critical

**Problem:** The order status transition map is duplicated in THREE places with DIFFERENT values:

| Location | File | Extra States |
|----------|------|-------------|
| **Canonical (API)** | `packages/utils/src/constants/order.constants.ts` | Has `pending`, `awaiting_review`, `approved`, `rejected` |
| **Admin frontend** | `apps/admin/src/lib/order.util.ts` | Missing `pending`, `awaiting_review`, `approved`, `rejected` |
| **Orders service** | `apps/api/src/orders/orders.service.ts` | Imports from `@excelrx/utils` ✅ |

The admin frontend has its own DIVERGENT copy that omits consultation-related states. If an order is in `awaiting_review` status, the admin UI will show zero valid transitions.

**Fix:**
- [ ] **A1.1** — Delete `apps/admin/src/lib/order.util.ts` entirely
- [ ] **A1.2** — Import `VALID_ORDER_TRANSITIONS`, `ORDER_STATUS_COLORS` from `@excelrx/utils` in all admin pages
- [ ] **A1.3** — Add `formatCurrency` to `packages/utils/src/format.util.ts`
- [ ] **A1.4** — Update `apps/admin/src/app/(dashboard)/orders/[id]/page.tsx` imports
- [ ] **A1.5** — Update `apps/admin/src/app/(dashboard)/page.tsx` status color map

---

### A2: Admin `getOrderById` Returns Incomplete Data 🔴 Critical

**Problem:** `AdminService.getOrder()` (~line 360) returns raw order + items + history. The admin order detail page expects `user`, `invoice`, `payment`, and `refund` fields. The admin service does NOT join these. The user-facing `OrdersService.getOrderById()` DOES return payment, refund, and consultation — but with userId ownership check.

**Fix:**
- [ ] **A2.1** — Add `user` join to `AdminService.getOrder()`: LEFT JOIN users on `orders.userId`
- [ ] **A2.2** — Add `payment` join: LEFT JOIN payments on `payments.orderId`
- [ ] **A2.3** — Add `refund` join: LEFT JOIN refunds on `refunds.paymentId`
- [ ] **A2.4** — Add `invoice` join: LEFT JOIN invoices on `invoices.orderId`
- [ ] **A2.5** — Verify the admin `OrderDetail` interface matches response shape

**Files:** `apps/api/src/admin/admin.service.ts` → `getOrder()`, `apps/admin/src/app/(dashboard)/orders/[id]/page.tsx`

---

### A3: Support Tickets — Zombie Module 🟡 Medium

**Problem:** DB schema, admin service methods, and admin UI all exist. But NO user-facing endpoint exists for creating tickets, NO web app page for submitting tickets, and the admin detail modal expects `replies` — no replies table exists.

**Fix (Integrate — recommended, ~2hrs):**
- [ ] **A3.1** — Create `support_ticket_replies` table in DB schema (`packages/database/src/schema/system.ts`)
- [ ] **A3.2** — Create `POST /support-tickets` user-facing endpoint (`@RequireAuthOnly()`)
- [ ] **A3.3** — Create `POST /support-tickets/:id/replies` endpoint (user + admin)
- [ ] **A3.4** — Create `GET /support-tickets` user-facing endpoint (filtered by userId)
- [ ] **A3.5** — Update `AdminService.getSupportTicket()` to JOIN and return replies
- [ ] **A3.6** — Build web app `/account/support` page
- [ ] **A3.7** — Add reply form to admin detail modal

---

### A4: VAT Rate Hardcoded Wrong 🟡 Medium

**Problem:** `payments.service.ts` line 27: `VAT_RATE_OTC = 5` — should be `20` for UK standard rate. The tasks.md says "20% OTC" but code uses 5%. Seed data uses `"20.00"`.

**Fix:**
- [ ] **A4.1** — Change `VAT_RATE_OTC` to `20` in `payments.service.ts`
- [ ] **A4.2** — Consider reading VAT rate from `settings` table for future flexibility

**File:** `apps/api/src/payments/payments.service.ts` → line 27

---

### A5: Admin Middleware — Cookie-Only Check 🟡 Medium

**Problem:** Admin middleware only checks if `refresh_token` cookie exists — no role verification. A User with a session cookie can access admin routes briefly before client-side AuthGuard redirects. Real RBAC is in the API's PermissionsGuard, so this is defense-in-depth.

**Fix:**
- [ ] **A5.1** — Consider JWT decode in middleware for edge-runtime role check
- [ ] **A5.2** — Ensure `AuthGuard` component doesn't flash admin content before redirect

**File:** `apps/admin/src/middleware.ts`

---

### A6: Role Escalation & Self-Assignment Security Gaps 🔴 Critical

**Problem:** `AdminService.updateUser()` allows setting roles via `UpdateUserSchema`. While some SuperAdmin checks exist in lines 531–547, updating user status still allowed non-SuperAdmins to suspend SuperAdmins (partially addressed in #27), and no explicit check prevents an Admin from assigning Doctor or Pharmacist credentials inappropriately without validation.

**Fix:**
- [ ] **A6.1** — Ensure only SuperAdmin can assign or revoke `SuperAdmin` role
- [ ] **A6.2** — Prevent self-role-modification (admin cannot change their own roles)
- [ ] **A6.3** — Add audit log entry for all user role and status changes

**File:** `apps/api/src/admin/admin.service.ts` → `updateUser()`

---

### A7: Untyped DTOs (`dto: any`) on Update Operations 🟡 Medium

**Problem:** ~9 update methods in AdminService accept `dto: any`. Controllers pass `@Body() body` directly without Zod validation on PATCH routes.

**Fix:**
- [ ] **A7.1** — Create Zod update schemas in `admin.dto.ts` (use `.partial()` of create schemas)
- [ ] **A7.2** — Apply `ZodValidationPipe` to all PATCH endpoints in `admin.controller.ts`
- [ ] **A7.3** — Replace `dto: any` with typed DTOs in service

**Files:** `admin.dto.ts`, `admin.controller.ts`, `admin.service.ts`

---

### A8: Inventory Decrement Race Condition 🟡 Medium

**Problem:** `payments.service.ts` `decrementInventory()` (~line 488) does individual UPDATE statements in a loop. Under concurrent load, two orders could both pass the `gte` check before either decrements. Also silently logs warning on insufficient stock instead of alerting.

**Fix:**
- [ ] **A8.1** — Wrap in `db.transaction()` with atomic decrement (CTE or FOR UPDATE)
- [ ] **A8.2** — Add low-stock notification when quantity drops below threshold

**File:** `apps/api/src/payments/payments.service.ts` → `decrementInventory()`

---

### A9: Dead CMS App (Payload CMS Stub) 🟢 Low

**Problem:** `apps/cms/src/` has `payload.config.ts` and `collections/` but is never referenced. All CMS uses custom Drizzle schema.

**Fix:**
- [ ] **A9.1** — Remove `apps/cms/` directory or add README explaining it's deferred

---

### A10: Missing User Dashboard Pages 🔴 Critical

**Problem:** Per tasks.md, User Dashboard is NOT built. Web app has `/account` (profile) but NO order history, consultation history, invoice download, or address management pages. API endpoints exist.

**Fix:**
- [ ] **A10.1** — Build `/account/orders` page
- [ ] **A10.2** — Build `/account/orders/[id]` page with invoice download
- [ ] **A10.3** — Build `/account/consultations` page
- [ ] **A10.4** — Build `/account/consultations/[id]` page
- [ ] **A10.5** — Build `/account/addresses` page
- [ ] **A10.6** — Add account section layout with sidebar/tabs

**Files to create:** `apps/web/src/app/account/{orders,consultations,addresses}/page.tsx` + layout

---

### A11: Consultation-to-Payment Flow Gap 🟡 Medium

**Problem:** No UI link from approved consultation to checkout. The checkout page accepts `consultationId` query param, but the web consultation page doesn't show a "Proceed to Payment" button when status is `approved`.

**Fix:**
- [ ] **A11.1** — Add "Proceed to Payment →" button on consultation page when status is `approved`
- [ ] **A11.2** — Link to `/checkout?consultationId={id}`

**File:** `apps/web/src/app/consultations/page.tsx`

---

### A12: Hard Deletes Without FK Checks 🟡 Medium

**Problem:** `deleteCategory()` hard-deletes without checking for products or child categories (raw DB FK error). `deleteVariant()` hard-deletes without checking order_items references.

**Fix:**
- [ ] **A12.1** — Check for products before deleting category
- [ ] **A12.2** — Check for child categories before deleting category
- [ ] **A12.3** — Check for order_items before deleting variant

**File:** `apps/api/src/admin/admin.service.ts` → `deleteCategory()`, `deleteVariant()`

---

### A13: Orphaned SEO Metadata on Delete 🟢 Low

**Problem:** `deleteBlogPost()` doesn't delete associated `seoMetadata`. `deleteCmsPage()` doesn't clean up `seoMetadata`, `cmsVersions`, or `cmsBlocks`.

**Fix:**
- [ ] **A13.1** — Delete seoMetadata in `deleteBlogPost()`
- [ ] **A13.2** — Delete seoMetadata, cmsVersions, cmsBlocks in `deleteCmsPage()`

**File:** `apps/api/src/admin/admin.service.ts`

---

### A14: Impersonation Missing Audit Log 🟡 Medium

**Problem:** `impersonateUser()` creates tokens but doesn't write audit log, doesn't mark session as impersonated, and has no server-side end-impersonation endpoint.

**Fix:**
- [ ] **A14.1** — Add audit log entry: action `"user.impersonate"`
- [ ] **A14.2** — Add `isImpersonated` flag to session/JWT
- [ ] **A14.3** — Add `POST /admin/users/:id/stop-impersonation` endpoint

**File:** `apps/api/src/admin/admin.service.ts` → `impersonateUser()`

---

### A15: Coming-Soon Mode Blocks Auth Routes 🟢 Low

**Problem:** When `FEATURE_PUBLIC_LAUNCH=false`, web middleware redirects ALL non-root routes to `/`, including `/login`, `/register`, etc.

**Fix:**
- [ ] **A15.1** — Add auth routes to `allowedDuringComingSoon` list

**File:** `apps/web/src/middleware.ts`

---

### A16: Questionnaire Submission Lacks Transaction Wrapping 🟡 Medium

**Problem:** In `QuestionnaireService.submitAnswers()` (`apps/api/src/questionnaire/questionnaire.service.ts`), answers and audit records are inserted inside a `for...of` loop without `db.transaction(...)`. If an error occurs halfway, partial responses remain in DB.

**Fix:**
- [ ] **A16.1** — Wrap questionnaire answer insertion and consultation status update inside `db.transaction(async (tx) => { ... })`.

**File:** `apps/api/src/questionnaire/questionnaire.service.ts` → `submitAnswers()`

---

### A17: Prescriptions Workflow Disconnected from API & UI 🔴 Critical

**Problem:** The `prescriptions` table exists in `packages/database/src/schema/medical.ts`, but there are NO NestJS API endpoints or service methods to issue, view, or dispense prescriptions. When a Doctor approves a consultation, no prescription record is generated. Pharmacists have no API or UI to mark prescriptions as dispensed.

**Fix:**
- [ ] **A17.1** — Auto-create a `prescriptions` row when Doctor approves consultation in `ConsultationService.review()`.
- [ ] **A17.2** — Create `GET /prescriptions` and `GET /prescriptions/:id` endpoints for prescribers, dispensers, and patients.
- [ ] **A17.3** — Create `PATCH /prescriptions/:id/dispense` endpoint for Pharmacists.
- [ ] **A17.4** — Wire Admin Pharmacy Queue UI (`apps/admin/src/app/(dashboard)/pharmacy/`) to call the dispense endpoint.

**Files:** `consultation.service.ts`, `medical.ts`, `apps/admin/src/app/(dashboard)/pharmacy/`

---

### A18: Patient Medical History Endpoints & UI Missing 🟡 Medium

**Problem:** The `medicalHistory` DB table exists (allergies, pre-existing conditions, current medications), but there are no API endpoints (`GET/PATCH /users/me/medical-history`) for users to populate it, nor is it shown to Doctors during consultation review.

**Fix:**
- [ ] **A18.1** — Add `GET /users/me/medical-history` and `PATCH /users/me/medical-history` in `UsersController`.
- [ ] **A18.2** — Include `medicalHistory` object in `ConsultationService.getById()` for Doctor review.
- [ ] **A18.3** — Build `/account/medical-history` page in the Web app.

**Files:** `users.controller.ts`, `consultation.service.ts`, `apps/web/src/app/account/`

---

### A19: Product Reviews & Ratings Subsystem Disconnected 🟢 Low

**Problem:** The `reviews` table (`packages/database/src/schema/system.ts`) and Admin UI (`/admin/reviews`) exist, but there are no user endpoints to submit reviews or fetch approved reviews on product detail pages.

**Fix:**
- [ ] **A19.1** — Create `POST /products/:id/reviews` (authenticated) and `GET /products/:id/reviews` (public).
- [ ] **A19.2** — Create Admin moderation endpoints (`PATCH /admin/reviews/:id/status`).
- [ ] **A19.3** — Display customer reviews and average rating on Web product pages.

---

### A20: System Notifications Subsystem Missing 🟡 Medium

**Problem:** `notifications` and `notificationPreferences` DB tables exist, but no notification service or endpoints exist to alert users of order status updates, consultation approvals, or prescription dispatches.

**Fix:**
- [ ] **A20.1** — Create `NotificationService` to log in-app notifications on key lifecycle events.
- [ ] **A20.2** — Add `GET /notifications` and `PATCH /notifications/:id/read` endpoints.
- [ ] **A20.3** — Add `GET/PATCH /users/me/notification-preferences` endpoints.

---

### A21: Inconsistent Audit Logging Coverage 🟡 Medium

**Problem:** `auditLogs` are recorded for inventory updates and user roles, but admin mutations for products, categories, treatments, coupons, CMS pages, feature flags, and refunds DO NOT emit `auditLogs` entries (violating MHRA / UK GDPR audit requirement).

**Fix:**
- [ ] **A21.1** — Add `auditLogs` emission to all mutating methods in `AdminService` and `PaymentsService` (for refunds).

**Files:** `admin.service.ts`, `payments.service.ts`

---

### A22: Coupon Code Usage & Expiry Enforcement Gaps 🟡 Medium

**Problem:** Coupon validation in `PaymentsService.createPaymentIntent` checks code validity initially, but `recordCouponUsage` happens asynchronously on webhook success. If a coupon expires or hits `maxUses` concurrently during checkout, over-usage can occur.

**Fix:**
- [ ] **A22.1** — Validate `expiresAt`, `isActive`, and `maxUses > currentUses` atomically when creating PaymentIntent.
- [ ] **A22.2** — Handle coupon reservation or atomic check-and-increment.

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

### Phase 3: Feature Completion — ~12 hrs

| # | Finding | Task IDs | Est. | Focus |
|---|---------|----------|------|-------|
| 15 | A10 — User dashboard pages | A10.1–A10.6 | 4h | Patient UX |
| 16 | A3 — Support tickets integration | A3.1–A3.7 | 2h | Support workflow |
| 17 | A18 — Medical history endpoints & UI | A18.1–A18.3 | 2h | Patient health record |
| 18 | A20 — Notifications subsystem | A20.1–A20.3 | 2h | Alerts & preferences |
| 19 | A11 — Consultation-to-payment link | A11.1–A11.2 | 1h | Checkout flow |
| 20 | A19 — Product reviews & ratings | A19.1–A19.3 | 1h | Catalog engagement |
| 21 | A15 — Coming-soon auth routes | A15.1 | 15m | Routing fix |
| 22 | A9 — Remove dead CMS app | A9.1 | 15m | Repo cleanup |

**Total: ~24.5 hours across 22 findings & 68 sub-tasks**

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
