# ExcelRx Phase 3 Production Readiness Remediation Plan

**Goal:** bring ExcelRx to a stable, secure, fully integrated state through Phase 3 and remove blockers before Phase 4 polish/compliance work starts.

**Audit basis:** inspected `docs/tasks.md`, `docs/audit-plan.md`, `docs/SYSTEM_DOCUMENTATION.md`, API modules, DB schema/seeds, Admin app, Web app, RBAC guards, Stripe/payment code, upload/storage code, and ran typechecks for API/Web/Admin.

**Important repo fact:** no root `tasks.md` existed before this plan. The previous phase plan is `docs/tasks.md`; treat it as historical context unless explicitly updated.

## 1. Master Findings

### Critical

| Issue | Root Cause | Required Outcome |
| --- | --- | --- |
| RBAC/UI mismatch across Admin roles | Backend uses role decorators inconsistently; sidebar is static; Support is blocked from Admin layout while support APIs allow Support | Single backend-enforced permission model plus role-aware Admin routing/sidebar/actions |
| Admin/User dashboard flows are visually present but not end-to-end correct | UI response expectations diverge from API shapes and missing routes | Every Phase 3 dashboard page must consume real API data with matching contracts |
| Orders export/date filtering broken | Admin UI calls `/admin/orders/export` and sends date/sort params, but API has no export route and `orders/:id` catches `export` | Add ordered export route, date filters, sorting, CSV response, tests |
| Consultation detail broken | Admin UI calls missing `/admin/consultations/:id`; user detail expects `answers`, API returns raw `responses` | Implement detail endpoint and normalized response with question text |
| Questionnaire flag rules unsafe/inconsistent | Admin UI suggests object-shaped rules; API evaluator expects array of rule objects; no robust validation | Standardize flag-rule schema, validate server-side, migrate/normalize existing bad data |
| Coupons, reviews, menus still exist despite removal requirement | They are implemented across UI/API/schema/seeds/payments/CMS/header | Remove complete dependency chains safely |
| Stripe configuration is environment-fragile | Frontend requires `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`; backend validates only secret/webhook at runtime; PaymentIntent flow is not deterministically checked | Deterministic startup/config checks and complete payment verification flow |
| File uploads are insufficiently secured | Upload validation trusts client MIME and allows SVG; no magic-number check/access policy/orphan cleanup | Centralized upload policy with server-side validation and safe public/private URL handling |

### High

| Issue | Root Cause | Required Outcome |
| --- | --- | --- |
| Product/inventory domain is under-modeled | Inventory is one row per variant but Admin UI includes unsupported history/bulk flows | Variant is source of saleable unit; inventory is stock ledger/current quantity; UI/API must match |
| Treatments do not persist product/questionnaire links correctly | Admin treatment create/update ignores `productIds` and `questionnaireId` sent by UI | Treatment editor must manage product associations and active questionnaire relationship |
| Feature flags incomplete | UI calls POST/DELETE but API only has GET/PATCH | Either remove feature flags or fully implement CRUD/runtime evaluation; recommended: keep only if used by runtime |
| Support flow partially integrated | Support user endpoints exist, Admin endpoints exist, but Admin layout blocks Support and reply ownership logic is inconsistent | Keep and fully implement Support with proper role access and user/admin reply flows |
| Audit logs not role-appropriate | Doctors see sidebar but API denies; audit page swallows errors | Audit logs should be SuperAdmin/Admin only; UI must hide from Doctor/Pharmacist/Support |
| Medical history behavior unclear but code points to persistent profile data | Schema is one-to-one `medical_history` per user; consultation includes it for doctor review | Treat as persistent user-owned profile data, supplemented by questionnaire answers, not overwritten by them |

### Medium

| Issue | Root Cause | Required Outcome |
| --- | --- | --- |
| API validation inconsistent | Several controllers accept `body: any` | Zod DTOs on all mutating endpoints |
| Admin pages expose unavailable actions | Static sidebar and buttons ignore role capability | Role/permission-aware page/action gating |
| Admin order filters incomplete | UI sends search/date/sort but service supports only status/search(order number) | Align API and UI filters |
| Blog incomplete professionally | Blog kept, but admin/user sync, metadata, read time, SEO, author/category/tag behavior need hardening | Production-ready structured blog |
| CMS architecture unsuitable | Generic CMS pages/blocks/menus are too broad; menus explicitly removed | Purpose-driven structured CMS only |
| Upload delete/orphan behavior missing | Storage records and product images can outlive owning records | Safe delete and cleanup plan |
| Fake/demo data remains in seeds and dashboard assumptions | Seed data includes coupons and test fixtures that look production-like | Dev-only fixtures clearly isolated; production seed minimal |

## 2. Master Feature Inventory

| Feature | Current State | Real Purpose | Dependencies | Decision | Work Required |
| --- | --- | --- | --- | --- | --- |
| Auth/session/MFA/CSRF | Mostly implemented | Secure user/admin access | Users, sessions, JWT, cookies | KEEP/FIX | Verify CSRF on all mutations; validate access-token/session behavior; add tests |
| RBAC/permissions | DB permissions exist but controllers mostly use roles | Security boundary | Roles, permissions, guards, Admin UI | REWORK | Define role matrix, use backend permissions, filter UI by capability |
| Admin dashboard shell | Static all-pages sidebar | Operational back office | RBAC, all admin APIs | REWORK | Role-specific navigation, dashboards, route guards |
| User dashboard | Exists but API contracts mismatch | Patient self-service | Orders, consultations, support, medical history | FIX | Correct API shapes, pages, details, empty/loading/errors |
| Questionnaire | Exists but rule schema mismatch | Medical screening | Treatments, consultations, doctors | FIX | Rule schema, template management, treatment association, submission/revision |
| Consultations | Lifecycle partial | Doctor review workflow | Questionnaire, medical history, prescriptions | FIX | Detail endpoints, transitions, doctor authorization, revision flow |
| Medical history | Persistent table + user UI | User-owned profile medical context | Users, consultations | KEEP/FIX | Persist profile data; display to doctors; do not auto-overwrite from questionnaires |
| Prescriptions | Basic API/UI exists | Doctor-issued pharmacist-dispensed medication record | Consultations, orders, pharmacists | FIX | Safer visibility, better pharmacy UI, audit/status transitions |
| Products/catalog | Exists | Public sellable catalog | Categories, variants, treatments, images | FIX | Remove reviews, align treatment/product links, validate variants |
| Inventory | Current stock only; UI expects history | Variant stock control | Product variants, orders, prescriptions | REWORK | Add inventory ledger/history or remove history UI; recommended ledger |
| Orders | Exists but filters/export/status auth broken | Order management and patient order history | Payments, inventory, prescriptions | FIX | API/UI contract, export, date filters, status permissions |
| Stripe/payments | Basic PaymentIntent + webhook | Secure payment/order synchronization | Orders, inventory, invoices | FIX | Deterministic config, idempotency, failure handling, no coupons |
| CMS pages/blocks | Generic page builder | Editable static content | Web pages, SEO | REWORK | Structured content only: FAQ, About, Team, How It Works, policies |
| Menus | Admin/API/schema/header dynamic menu | No longer required | CMS/header/seeds | REMOVE | Remove UI/API/schema/types/seeds/header dependency |
| Blog | Exists | Content marketing/education | CMS API, SEO, images | FIX | Metadata/read time/author/category/tags/publish flow |
| Coupons | Deeply coupled | Not required | Orders/payments/schema/seeds/admin | REMOVE | Remove all coupon code paths and discount UI/API/schema |
| Reviews | Implemented | Not required | Catalog/admin/schema/web | REMOVE | Remove review endpoints/UI/schema/product display |
| Feature flags | Partial CRUD | Optional runtime control | System schema/admin UI | DECIDE/FIX | Keep only if runtime uses them; otherwise remove |
| Support tickets | User/API/Admin partial | Customer support | Support role, User dashboard, Admin dashboard | KEEP/FIX | Full user/admin lifecycle and permissions |
| Audit logs | Exists | Security/compliance trace | All mutations, admin UI | FIX | Role policy, filtering, retention, sensitive data policy |
| Uploads/media | Basic S3 upload | Product/blog/CMS media | Storage, admin, web rendering | FIX | Central policy, validation, access, deletion, previews |
| Notifications | Basic module exists | User/admin lifecycle alerts | Orders, consultations, support | FIX/VERIFY | Connect to real lifecycle events and dashboard surfaces |
| Waitlist | Exists | Pre-launch lead capture | Web/API/Admin | KEEP/FIX | Validate scope and hide/remove after launch if not needed |

## 3. Dependency-Aware Implementation Plan

### Epic 1 — Establish production domain and security contracts

#### Task 1.1 — Preserve this root plan as the implementation source of truth

**Problem:** `docs/tasks.md` and `docs/audit-plan.md` mark many items complete, but source verification shows broken integrations and features now marked for removal.

**Scope:**

- Treat root `tasks.md` as the implementation source of truth.
- Preserve `docs/tasks.md` as historical sprint plan unless explicitly replacing docs.
- Mark previous “complete” claims as superseded by this audit.

**Acceptance criteria:**

- Root `tasks.md` exists.
- It states that Phase 3 is not complete until the completion gate passes.
- It lists removals for coupons, reviews, menus.

**Verification:**

- Confirm root `tasks.md` exists.
- Confirm implementation agent can follow tasks without reopening `docs/tasks.md`.

#### Task 1.2 — Define final role/permission matrix

**Problem:** Roles are inconsistent. Support has support/refund permissions in seed data but is blocked from Admin layout. Doctor/Pharmacist can see all sidebar pages but backend denies many pages.

**Likely files/modules:**

- `packages/database/src/seed-dev.ts`
- `packages/database/src/seed-prod.ts`
- `apps/api/src/common/guards/permissions.guard.ts`
- `apps/api/src/admin/admin.controller.ts`
- `apps/admin/src/app/(dashboard)/layout.tsx`
- `apps/admin/src/components/admin-sidebar.tsx`

**Intended behavior:**

- SuperAdmin: all admin/system access.
- Admin: operational admin except SuperAdmin-only settings/feature flags/user escalation.
- Doctor: consultations, questionnaire read, relevant patient medical history, own/pending clinical work, prescriptions they issued.
- Pharmacist: pharmacy dispensing, inventory read/update if allowed, prescriptions requiring dispense, relevant order fulfillment info.
- Support: support tickets, limited order read, partial refund only if business approves; no medical data beyond what support legitimately needs.
- User: own account, own orders, own consultations, own support tickets, own medical history.

**Security requirements:**

- Backend is source of truth.
- Do not trust JWT role payload alone for authorization decisions where DB guard can evaluate roles/permissions.
- UI hiding is convenience only.
- Direct API calls, URL changes, modified client state, or JWT tampering must not grant access.

**Acceptance criteria:**

- Every protected controller method has explicit `@Permissions(...)` or role policy.
- Static sidebar replaced by capability-aware navigation.
- Unauthorized pages are hidden and direct navigation shows a clear 403/unauthorized state.
- Support can access only support-approved admin pages.
- Doctor/Pharmacist do not see Users, CMS management, feature flags, settings, reviews/coupons/menus, or audit logs.

**Verification:**

- API tests for each role against representative allowed/forbidden endpoints.
- Browser tests logging in as SuperAdmin/Admin/Doctor/Pharmacist/Support/User and checking visible navigation plus direct URL access.
- Manual API calls with altered frontend state must still return 403.

#### Task 1.3 — Standardize validation/error contracts

**Problem:** `ZodValidationPipe` exists, but several controllers still accept `body: any`; UI error handling is inconsistent.

**Likely files/modules:**

- `apps/api/src/admin/dto/admin.dto.ts`
- `apps/api/src/orders/orders.controller.ts`
- `apps/api/src/payments/payments.controller.ts`
- `apps/api/src/consultation/consultation.controller.ts`
- `apps/api/src/support/support.controller.ts`
- `apps/api/src/waitlist/waitlist.controller.ts`
- `apps/api/src/common/filters/http-exception.filter.ts`

**Intended behavior:**

- All mutating endpoints validate request bodies server-side with Zod.
- API returns structured field-level errors.
- UI displays field errors or clear actionable messages.
- No raw stack traces in production.

**Acceptance criteria:**

- No production controller mutation accepts unvalidated `body: any`.
- Payment/order/consultation/support/questionnaire endpoints have DTO schemas.
- UI components show meaningful loading, empty, success, validation, and server-error states.

**Verification:**

- Unit tests for DTO failures.
- API tests confirm 400 response shape includes field errors.
- Browser tests confirm validation messages display without losing entered data.

### Epic 2 — Remove features that no longer belong

#### Task 2.1 — Remove Coupons completely

**Problem:** Coupons are explicitly out of scope but are deeply coupled into Admin UI, order schema, payment creation, webhook logic, tests, and seeds.

**Likely files/modules:**

- Admin: `apps/admin/src/app/(dashboard)/coupons`, sidebar, middleware route lists.
- API: `AdminController` coupon routes, `AdminService` coupon methods, `PaymentsService` coupon calculation/reservation/recording.
- DB: `packages/database/src/schema/commerce.ts`, migrations, seeds.
- Audit constants: `packages/database/src/schema/audit.ts`.
- Tests: payment/admin tests referencing coupons.

**Intended behavior:**

- No coupon creation, validation, reservation, usage, or discount application exists.
- Orders may keep `discountTotal` only if a future non-coupon discount mechanism is explicitly required; otherwise set to zero and remove `couponCode`.
- Checkout has no coupon input or hidden support for coupon codes.

**Database implications:**

- Add migration to drop `coupon_usage`, `coupons`, and `orders.coupon_code` if safe.
- If preserving historical discount amounts, keep `orders.discount_total` as generic immutable order financial field.

**Acceptance criteria:**

- `rg -i "coupon"` returns only historical migration references or intentional migration notes.
- PaymentIntent creation ignores/removes coupon code input.
- Seeds no longer create coupons.
- Admin sidebar/middleware/routes no longer include coupons.

**Verification:**

- API tests for payment creation without coupon paths.
- DB migration test from current schema.
- Browser checkout confirms no coupon UI and correct totals.

#### Task 2.2 — Remove Reviews completely

**Problem:** Reviews are explicitly out of scope but exist in DB schema, API endpoints, Admin moderation UI, Web product display, and shared API types.

**Likely files/modules:**

- `packages/database/src/schema/reviews.ts`
- `packages/database/src/schema/index.ts`
- `apps/api/src/catalog/catalog.controller.ts`
- `apps/api/src/catalog/catalog.service.ts`
- `apps/api/src/admin/admin.controller.ts`
- `apps/api/src/admin/admin.service.ts`
- `apps/admin/src/app/(dashboard)/reviews`
- `apps/web/src/lib/api.ts`
- Product detail page review components.

**Intended behavior:**

- No user review submission/fetching.
- No Admin moderation.
- No product rating display.

**Acceptance criteria:**

- Review routes return 404/not registered.
- Product pages render without review/rating assumptions.
- Review table is dropped via migration if no data retention requirement exists.

**Verification:**

- `rg -i "review"` only finds legitimate clinical review/consultation references, not product reviews.
- Catalog tests updated accordingly.

#### Task 2.3 — Remove Menus completely

**Problem:** Menus are explicitly marked for removal but still power the public header via `getCmsMenu("main_nav")`, with Admin menu UI/API/schema/seeds.

**Likely files/modules:**

- `apps/admin/src/app/(dashboard)/cms/menus`
- `apps/api/src/admin/admin.controller.ts`
- `apps/api/src/admin/admin.service.ts`
- `apps/api/src/cms/cms.controller.ts`
- `apps/api/src/cms/cms.service.ts`
- `packages/database/src/schema/cms.ts`
- `packages/types/src/cms/cms.schema.ts`
- `apps/web/src/components/header.tsx`
- `apps/web/src/lib/api.ts`
- Seeds in `packages/database/src/seed-dev.ts`.

**Intended behavior:**

- Public navigation becomes fixed application UI, not database-managed.
- Admin menu management disappears.
- Menu endpoints and schema removed unless historical migration constraints require a transitional drop.

**Acceptance criteria:**

- Header/footer no longer fetch menus.
- Admin sidebar no longer includes CMS Menus.
- `cms_menus` and `cms_menu_items` removed from schema/migrations/seeds.
- No dead menu endpoints.

**Verification:**

- Public header renders with fixed nav: Treatments, Products, Blog, About/FAQ if retained.
- API route `/cms/menus/:identifier` no longer exists.
- `rg -i "cmsMenu|cms_menus|menu_items"` has only migration history if unavoidable.

### Epic 3 — RBAC-aware Admin remediation

#### Task 3.1 — Replace static Admin sidebar with permission-aware navigation

**Problem:** `AdminSidebar` lists every page for every allowed dashboard role.

**Intended behavior:**

- Navigation items declare required permission/role metadata.
- Hidden items must match backend authorization.
- Badges endpoint must be callable by every role that sees badge-dependent pages or split into role-specific badge endpoints.

**Acceptance criteria:**

- Doctor sees Dashboard/Consultations/Questionnaires-read if intended, not Users/Orders unless explicitly allowed.
- Pharmacist sees Pharmacy/Inventory/limited Orders if intended.
- Support sees Support Tickets and limited Orders if intended.
- SuperAdmin/Admin see operational pages minus removed Coupons/Reviews/Menus.

**Verification:**

- Browser nav tests per role.
- Direct URL tests for hidden pages return 403 or app unauthorized page.

#### Task 3.2 — Build role-specific dashboards

**Problem:** Shared Admin dashboard endpoint is SuperAdmin/Admin only, while Doctor/Pharmacist can enter dashboard shell and see errors/empty states.

**Intended behavior:**

- SuperAdmin/Admin: system KPIs.
- Doctor: pending consultations, info-required follow-ups, recent decisions.
- Pharmacist: prescriptions awaiting dispensing, low stock, recent dispenses.
- Support: open tickets, urgent tickets, assigned/recent replies.
- Unauthorized role: no dashboard access.

**Acceptance criteria:**

- Dashboard route loads without 403 for each permitted admin role.
- Dashboard cards use real API data.
- No fake metrics.

**Verification:**

- Browser tests for each role.
- API tests for role-specific dashboard endpoints.

#### Task 3.3 — Align Admin page access and actions with backend permissions

**Problem:** Pages expose buttons that fail after click due to role mismatch.

**Scope:**

- Users
- Orders/refunds
- Products/categories/treatments
- Inventory/pharmacy
- Consultations/questionnaires
- CMS/blog
- Support tickets
- Audit logs
- Settings/feature flags
- Waitlist/health

**Acceptance criteria:**

- Every visible button maps to an allowed backend action.
- Forbidden actions are hidden or disabled with clear explanation.
- Backend still rejects direct calls.

**Verification:**

- Role matrix browser tests.
- API forbidden tests.

### Epic 4 — User Dashboard Phase 3 completion

#### Task 4.1 — Fix User Orders API contract and runtime error

**Problem:** Web orders page expects `Order[]`; API returns `{ items, total }`.

**Likely files/modules:**

- `apps/web/src/app/account/orders/page.tsx`
- `apps/web/src/app/account/orders/[id]/page.tsx`
- `apps/api/src/orders/orders.service.ts`

**Intended behavior:**

- Orders page reads `data.items`.
- Order list includes enough fields for UI without assuming `items` if not returned.
- Order detail loads line items, payment, refund, invoice, status history.

**Acceptance criteria:**

- Orders page does not crash.
- Empty state, loading, error, pagination, detail link work.
- Users can only access own orders.

**Verification:**

- API test: user A cannot read user B order.
- Browser test: login user, view orders, view order detail, refresh page.

#### Task 4.2 — Complete User Consultation detail

**Problem:** User detail expects `answers` with question text; API returns `responses` with question IDs only.

**Intended behavior:**

- `GET /consultations/:id` returns consultation, treatment name, status, clinical notes/rejection reason, normalized answers with question text, and payment/order CTA eligibility.
- Approved consultations show checkout CTA only when no paid order exists.
- `info_required` exposes a clear revision path.

**Acceptance criteria:**

- Detail page renders real questionnaire answers.
- Missing consultation returns user-friendly not-found.
- Own-data authorization enforced.

**Verification:**

- API tests for owner/non-owner.
- Browser test for pending/reviewing/approved/rejected/info_required statuses.

#### Task 4.3 — Complete medical history as persistent user-owned profile data

**Decision:** Medical history is persistent user-owned profile data, based on one-to-one `medical_history` schema and account UI. Questionnaire answers supplement but do not overwrite it.

**Required behavior:**

- User can create/update own conditions, allergies, current medications.
- Doctor can view medical history during consultation review.
- Pharmacist sees only limited medication/dispensing-relevant data if policy allows.
- Changes are audit logged.

**Acceptance criteria:**

- Empty history returns empty arrays, not errors.
- Backend validates arrays and reasonable item lengths.
- Doctor consultation detail includes history.

**Verification:**

- API tests for ownership and role access.
- Browser test: user edits history; doctor sees updated history on consultation.

#### Task 4.4 — Complete User Support Tickets

**Decision:** KEEP support tickets.

**Problem:** Support flow exists but needs role/admin integration and complete lifecycle.

**Required behavior:**

- User can create ticket, list own tickets, view thread, reply while open.
- Admin/Support can list tickets, view details, reply, change status/priority.
- User cannot reply to another user’s ticket.
- Support replies must not be blocked by user ownership checks.

**Acceptance criteria:**

- Separate user service and admin support service behavior are correct.
- Ticket statuses and priorities are validated.
- Closed ticket reply behavior is defined and enforced.

**Verification:**

- API tests: user ownership, support role access, admin reply, status transition.
- Browser tests: user creates ticket; Support sees and replies; user sees reply.

### Epic 5 — Questionnaire and consultation lifecycle

#### Task 5.1 — Standardize questionnaire admin model

**Problem:** Admin flag-rule UI suggests `{ reject: [], refer: [] }`; API expects `FlagRule[]`.

**Required behavior:**

- A question’s `flagRules` is always an array of `{ operator, value, action, message }`.
- Admin UI provides structured controls, not raw JSON as the primary interface.
- Existing malformed flag rules are normalized or rejected with migration/repair script.

**Acceptance criteria:**

- Admin cannot save invalid options/flag rules.
- Created questionnaires display correctly in treatment selectors using title, version, treatment.
- Only one active template per treatment unless versioning policy says otherwise.

**Verification:**

- Unit tests for flag-rule parser/evaluator.
- Browser test: create questionnaire, add questions/rules, link treatment, reload and edit.

#### Task 5.2 — Fix treatment/questionnaire/product associations

**Problem:** Treatments UI sends `questionnaireId` and `productIds`, but `createTreatment`/`updateTreatment` ignore these relationships.

**Required behavior:**

- Treatment has many linked products through `treatment_products`.
- Questionnaire belongs to treatment via `questionnaire_templates.treatment_id`; treatment UI should select active questionnaire by creating/updating template relationship or show active template.
- Product selector must show product name/variant summary and persist associations.

**Acceptance criteria:**

- Creating/updating a treatment persists product links.
- Treatment list returns `productIds`, product names/counts, active questionnaire title/version.
- Public treatment page shows associated products.

**Verification:**

- API tests for create/update/list treatment links.
- Browser test: Admin links products/questionnaire; public treatment loads correct products/questionnaire.

#### Task 5.3 — Complete questionnaire submission and revision flow

**Required behavior:**

- User starts consultation for treatment.
- Correct active questionnaire loads.
- Required questions validated server-side.
- Answers persist transactionally.
- Flag rules evaluate deterministically.
- Status transitions:
  - no blocking flags → `reviewing`
  - reject flag → either auto-rejected or doctor review, per finalized business rule; recommended: safety flags should route to doctor unless explicit auto-reject is approved
  - request info → `info_required`
- User can revise answers only when `info_required`.
- Answer audit stores old/new values, actor, IP/user agent, action type.

**Acceptance criteria:**

- No `flagRules is not iterable`.
- Duplicate submissions do not create conflicting response sets.
- Revision replaces/currently supersedes answers according to defined audit policy.
- Doctor can review full answers with question text.

**Verification:**

- Unit tests for evaluator operators.
- API tests for required validation, malformed rules, duplicate submit, revision.
- E2E: Admin creates questionnaire → links treatment → User submits → Doctor reviews → approve/reject/request info → user sees result.

#### Task 5.4 — Complete consultation detail and review workflow

**Problem:** Admin detail route missing; state names are inconsistent (`request_info` in UI vs `info_required` in schema/service).

**Required behavior:**

- Add `GET /admin/consultations/:id`.
- Normalize status values to `pending`, `reviewing`, `approved`, `rejected`, `info_required`.
- Doctor review requires doctor profile.
- Admin/SuperAdmin review policy must be explicit: either allowed as clinical override with audit, or not allowed. Recommended: only Doctor can approve/reject clinically; Admin can view/assign/escalate.
- Approval creates prescription once, idempotently.
- Rejection/request-info stores reason/notes and notifies user.

**Acceptance criteria:**

- Admin modal/detail page works.
- User detail works.
- Invalid transitions return 400 with meaningful message.
- Clinical actions are audit logged.

**Verification:**

- API state transition tests.
- Browser Doctor flow test.

### Epic 6 — Product, variant, inventory, prescriptions, orders

#### Task 6.1 — Define product/inventory source of truth

**Decision:** Product is catalog content; product variant is saleable SKU/price; inventory is stock for variant. Do not create a separate inventory product concept.

**Required behavior:**

- Inventory row must exist for every active variant or be created automatically with quantity 0.
- Inventory updates operate on variant IDs.
- Public product availability derives from variant status + inventory.
- Prescription/consultation product resolution must select an explicitly linked variant or require user selection; do not silently choose cheapest variant unless that is a documented rule.

**Acceptance criteria:**

- No duplicate product representation.
- Treatment → product → variant → inventory relationship is clear in UI/API.
- Pharmacist UI does not expose raw UUIDs as primary identifiers; show SKU/product/variant/patient/order summary.

**Verification:**

- API tests for variant creation creates inventory.
- Browser admin product/inventory update and public visibility test.

#### Task 6.2 — Implement or remove inventory history UI

**Problem:** Admin inventory page calls `/admin/inventory/:variantId/history`; API route does not exist.

**Recommended behavior:** implement inventory ledger/history.

**Required behavior:**

- Add `inventory_movements` table: variantId, delta, previousQuantity, newQuantity, reason, actorId, sourceType/sourceId, createdAt.
- Stock updates and payment decrements write movements.
- History endpoint returns ledger entries for variant.

**Acceptance criteria:**

- History modal loads real data.
- Bulk updates either implemented fully with ledger entries or removed from UI.

**Verification:**

- API tests for update/history.
- Browser test for history after stock update and payment.

#### Task 6.3 — Harden prescriptions/pharmacy workflow

**Problems:**

- Pharmacy UI exposes raw IDs.
- Pharmacist visibility may include unassigned prescriptions across all patients without enough context.
- Dispensing changes order status only if order is `processing`, but payment webhook sets orders to `paid`.

**Required behavior:**

- Define order state after payment for prescription items: recommended `paid` → `processing` after clinical/fulfillment handoff, then `dispensed`.
- Pharmacy queue shows patient name, treatment, product/variant, order number, prescription issue date, validity.
- Dispense requires Pharmacist role and pharmacist profile.
- Dispense is idempotent and audited.

**Acceptance criteria:**

- Pharmacist can perform legitimate dispensing and no clinical approval.
- Doctor cannot dispense.
- Dispensing updates prescription and related order consistently.

**Verification:**

- API tests for role/profile checks.
- E2E: Doctor approves → prescription issued → user pays → Pharmacist dispenses → order status updates.

#### Task 6.4 — Fix orders API, admin filters, export, and status permissions

**Problems:**

- `/admin/orders/export` missing and route conflict with `orders/:id`.
- UI date filters/sort not implemented by API.
- User orders contract mismatch.
- Doctor/Pharmacist currently can update orders broadly via role decorators.

**Required behavior:**

- Declare static routes like `orders/export` before `orders/:id`.
- Implement export CSV with same filters as list.
- Support filters: status, search, dateFrom/dateTo inclusive boundaries, sortBy/sortOrder, pagination.
- Validate UUID route params.
- Restrict status transitions by permission:
  - Admin/SuperAdmin: operational status changes/refunds.
  - Pharmacist: dispense/fulfillment-specific transitions only through pharmacy workflow.
  - Doctor: no general order updates unless explicitly approved.
  - Support: limited read/refund if approved.

**Acceptance criteria:**

- Date filtering handles local date input as full-day range with timezone-safe conversion.
- Export returns CSV with correct content type and filename.
- `/admin/orders/export` no longer hits `orders/:id`.
- User order pages work.

**Verification:**

- API tests for route ordering, date boundary dates, sort, export, forbidden updates.
- Browser test admin export and filters.

### Epic 7 — Stripe and payments

#### Task 7.1 — Make Stripe config deterministic

**Problem:** UI can show “Payment system is not configured” when frontend publishable key is missing even if backend can create client secrets.

**Required behavior:**

- Validate required Stripe envs at app startup or health/readiness:
  - API: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
  - Web: `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- Detect mismatched test/live modes between publishable and secret keys.
- Document local env setup in root `.env.example` and README.
- Provide clear admin/health status for payment config without exposing secrets.

**Acceptance criteria:**

- Misconfigured Stripe fails fast or shows explicit readiness error before checkout.
- Same env setup works across devices.
- No placeholder keys in production.

**Verification:**

- Config tests for missing/mismatched keys.
- Manual local checkout on clean environment.

#### Task 7.2 — Harden PaymentIntent/order synchronization

**Required behavior:**

- Payment creation validates items/consultation ownership and eligibility.
- Prescription-only checkout requires approved consultation.
- Idempotency for repeated checkout initiation.
- Webhook processing is idempotent and transactional where DB state must stay consistent.
- Payment failed/cancelled states update order/payment consistently.
- Inventory decrement failures do not silently leave paid orders in normal flow; create explicit fulfillment exception/admin alert state.

**Acceptance criteria:**

- Duplicate webhook does not duplicate inventory decrement, invoice, email, or order history.
- Failed payment visible to user/admin.
- Order status history accurately records source.

**Verification:**

- Unit tests for webhook idempotency.
- Stripe test card E2E: success, failure, duplicate webhook replay.
- API tests for unauthorized consultation checkout.

#### Task 7.3 — Remove coupon/discount paths from payment totals

**Problem:** Coupon removal requires payment recalculation cleanup.

**Required behavior:**

- Payment totals use subtotal + shipping + VAT only unless a retained generic discount mechanism is explicitly approved.
- Existing order historical `discountTotal` may remain read-only for old data.
- Checkout UI hides discount line when zero.

**Verification:**

- Payment tests update expected totals.
- `rg -i coupon` clean per Task 2.1.

### Epic 8 — CMS redesign and Blog production readiness

#### Task 8.1 — Redesign CMS as structured content

**Problem:** Current generic pages/blocks plus menus are unsuitable and too broad.

**Required behavior:**

- Keep structured editable content:
  - FAQ entries
  - About Us content
  - People/team entries
  - How It Works steps
  - Compliance/policy pages if required
- Remove dynamic navigation menus.
- Keep fixed app routes for core product navigation.
- CMS pages should not control application structure.

**Acceptance criteria:**

- Admin CMS UI is purpose-driven, not generic page-builder-first.
- Web consumes structured content with stable rendering.
- Draft/published status works.

**Verification:**

- Browser Admin CMS edit → Web page updates after refresh.
- API tests for structured content CRUD and published-only public fetch.

#### Task 8.2 — Keep and harden Blog

**Problems:** Blog content created in Admin may not appear correctly; metadata/read time/publish details incomplete.

**Required behavior:**

- Admin can create/edit/delete draft/published posts.
- Fields: title, slug, excerpt, content, category, tags, author, cover image, read time, publishedAt, SEO title/description/OG image.
- Read time can be manually entered and optionally auto-calculated default.
- Public listing shows title, excerpt, category, tags, author, published date, read time, image.
- Detail page renders content safely and includes metadata/SEO.

**Acceptance criteria:**

- Slugs unique and validated.
- Draft posts not public.
- Published posts appear in public listing/detail.
- Deleted posts are not public.
- Metadata is visible and correct.

**Verification:**

- API tests for publish/draft/delete.
- Browser test Admin create publish → Web listing/detail.
- SEO checks for Article schema/OG/canonical in Phase 4 readiness.

### Epic 9 — Feature flags, audit logs, uploads, support hardening

#### Task 9.1 — Decide and finish or remove feature flags

**Current evidence:** DB schema and Admin UI exist; UI calls POST/DELETE but API only implements GET/PATCH. Runtime evaluation usage is unclear.

**Decision rule:**

- If no runtime code consumes feature flags, REMOVE Admin UI/API/schema/seeds.
- If needed for launch controls, KEEP and fully implement.

**If kept, required behavior:**

- CRUD API: GET/POST/PATCH/DELETE.
- Runtime evaluation helper with safe default.
- Cache with invalidation.
- SuperAdmin-only management; Admin may read only if needed.
- Audit all changes.

**Acceptance criteria:**

- `POST /api/v1/admin/feature-flags` works or route/UI no longer exists.
- Runtime consumers are documented.

**Verification:**

- API tests for CRUD/authorization.
- Browser test create/toggle/delete.

#### Task 9.2 — Fix audit log policy and UI

**Problem:** Audit logs fail for Doctor because UI shows page but API denies; UI swallows load errors.

**Required behavior:**

- Audit logs visible only to SuperAdmin/Admin unless compliance requires role-limited entity logs.
- UI hides page for Doctor/Pharmacist/Support.
- Error state displays clear message.
- Sensitive data redacted in logs.
- Security-critical events logged: login failures/lockouts, role changes, impersonation, payment/refund, clinical decisions, support status changes, upload/delete.

**Acceptance criteria:**

- No unauthorized role sees audit logs nav.
- API denies direct unauthorized access.
- Audit log list filters by action/entity/actor/date.

**Verification:**

- Role tests.
- Mutation tests assert audit entries.

#### Task 9.3 — Centralize secure file upload/media handling

**Problem:** Uploads trust MIME, allow SVG, lack magic-number validation, deletion/orphan cleanup, and access policy.

**Required behavior:**

- Central upload policy by use case:
  - product/blog/CMS images: JPEG/PNG/WebP only unless SVG explicitly sanitized or disallowed; recommended disallow SVG.
  - documents/PDF: only where needed.
- Validate magic numbers server-side.
- Enforce size limits per file type.
- Generate safe filenames; preserve original name only as metadata.
- Store object key in DB where deletion is needed, not only public URL.
- Product image delete endpoint removes DB row and S3 object.
- Private medical/consultation documents use signed URLs, not public URLs.
- Handle upload failures and orphan cleanup.

**Acceptance criteria:**

- Invalid MIME or spoofed content rejected.
- SVG rejected or sanitized.
- Product/blog image preview works after upload and after refresh.
- Deleted media no longer renders and storage object removed.

**Verification:**

- API tests using spoofed files.
- Browser upload/preview/delete tests.
- Security test for private file access.

### Epic 10 — Testing, E2E, and regression gates

#### Task 10.1 — Add automated coverage for critical flows

**Required tests:**

- Auth: login, refresh, CSRF-protected mutation, role-denied route.
- RBAC: all roles against representative endpoints.
- Questionnaire: create/link/load/submit/flag/revise/review.
- Consultation: pending → reviewing → approved/rejected/info_required.
- Orders: user list/detail, admin list/filter/export/status.
- Payments: intent, success webhook, failed payment, duplicate webhook.
- Inventory: update/history/payment decrement.
- Support: user create/reply, Support/admin reply/status.
- Blog/CMS: admin publish → public render.
- Removals: coupons/reviews/menus routes/pages absent.

**Verification commands:**

- `pnpm --filter @excelrx/api typecheck`
- `pnpm --filter @excelrx/web typecheck`
- `pnpm --filter @excelrx/admin typecheck`
- `pnpm --filter @excelrx/api test`
- Add and run Playwright E2E for core flows.

#### Task 10.2 — Remove fake production data and isolate demo fixtures

**Problem:** Seeds include coupons and demo/test orders/consultations; dashboard can appear real from fixtures.

**Required behavior:**

- Production seed contains only roles, permissions, essential settings.
- Dev seed contains clearly demo-only users/catalog/orders/consultations.
- No fake metrics in production UI.

**Acceptance criteria:**

- `seed-prod.ts` has no fake users/orders/coupons/reviews.
- Dashboard metrics always come from DB or show empty state.
- Demo data labeled in dev docs.

**Verification:**

- Inspect seeds.
- Run production seed against empty DB in test environment.

## 4. Phase 3 Completion Gate

Phase 3 is complete only when all of the following pass:

- Stripe checkout works end-to-end with test card payment success and failure.
- Payment webhook updates payment/order state exactly once.
- User dashboard works for profile, addresses, medical history, orders, order details, consultations, consultation details, and support tickets.
- Admin dashboard works per role with correct page/action visibility.
- Doctor can review real consultation details, questionnaire answers, and medical history.
- Pharmacist can dispense legitimate prescriptions and update related order state.
- Support can manage support tickets if Support is retained.
- Questionnaire creation, treatment association, user submission, flag evaluation, doctor review, and revision flow work end-to-end.
- Products, variants, treatments, inventory, prescriptions, and orders use consistent data relationships.
- Orders export/date filtering/sorting/pagination work.
- CMS is purpose-driven and menus are removed.
- Blog create/edit/publish/delete renders correctly on Web.
- Coupons, reviews, and menus are fully removed from UI/API/schema/seeds/types/tests.
- Feature flags are either fully implemented or fully removed.
- File uploads are validated and previews persist.
- Backend authorization denies direct unauthorized API access.
- No production UI uses fake data.
- API/Web/Admin typechecks pass.
- Critical unit/API/E2E tests pass.
- No known Critical or High issues remain.

After completing the checklist, perform an independent source-level audit before marking Phase 3 complete.

## 5. Phase 4 Readiness Assessment

| Phase 4 Task | Current Status | Readiness Classification | Required Before Phase 4 |
| --- | --- | --- | --- |
| UI/UX responsive pass | UI exists but flows are confusing and role pages broken | BLOCKED | Complete Phase 3 flows and remove dead pages |
| Micro-animations/transitions | Non-essential | READY after Phase 3 | Do after functional stability |
| Trust signals/compliance badges | Footer/header content incomplete | NEEDS IMPLEMENTATION | CMS/compliance content model must be stable |
| Dynamic metadata | Partial blog/CMS metadata exists | NEEDS REFACTOR | Blog/CMS/product models finalized |
| Schema.org JSON-LD | Not complete | NEEDS IMPLEMENTATION | Stable product/blog/FAQ content |
| Sitemap/robots | Not complete | NEEDS IMPLEMENTATION | Final route inventory after removals |
| OG/Twitter cards | Partial | NEEDS IMPLEMENTATION | Blog/CMS media model fixed |
| `next/image` optimization | Upload/media model incomplete | BLOCKED | Secure media URLs and dimensions policy |
| Core Web Vitals audit | Premature | NEEDS VERIFICATION | Finish real flows/pages first |
| Security hardening | Some headers/CSRF/rate limiting exist; RBAC/uploads gaps remain | BLOCKED | RBAC, validation, upload, payment hardening complete |
| File upload validation | Incomplete | NEEDS IMPLEMENTATION | Complete Epic 9.3 |
| OWASP/ZAP scan | Not started | READY after security fixes | Run after stable local deployment |
| Compliance pages/policies | CMS redesign pending | BLOCKED | Structured CMS/policy content ready |
| GPhC/MHRA/company footer details | Not complete | NEEDS IMPLEMENTATION | Final fixed navigation/footer |
| Checkout medicines disclaimer | Partial text exists | NEEDS VERIFICATION | Confirm checkout and prescription flow stable |
| Granular consent | Not complete | NEEDS IMPLEMENTATION | Add to registration/checkout/consultation as required |
| DSAR/data retention | Not started | NEEDS IMPLEMENTATION | Stable user/order/medical/support data model |
| WCAG audit | Premature | NEEDS VERIFICATION | Run after UI/UX pass |

**Phase 4 may not start** until all BLOCKED items above are unblocked by this remediation plan.

## 6. Definition of Done

A feature is not done until:

- Frontend implementation is complete.
- Backend/API implementation is complete.
- Database schema/migrations/seeds are correct.
- Server-side validation is complete.
- Backend authorization is enforced.
- Frontend role/action visibility matches backend policy.
- Loading, empty, success, validation, and error states exist.
- Real persisted data is used.
- Dependent Admin → Web and Web → Admin flows are integrated.
- Security boundaries are tested.
- Unit/API/E2E verification is complete for happy path and failure path.
- Removed features have no UI/API/schema/seed/type/test leftovers.
- No Critical or High known issues remain.
- Refreshing/navigating does not lose persisted state.
- Another independent audit confirms Phase 3 completion and Phase 4 readiness.
