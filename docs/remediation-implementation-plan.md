# Remediation Implementation Plan

> Scope: Roles & Permissions, Cookie Consent, Products/Inventory, S3 Uploads + Site UX, UK Addresses & Checkout.
> Status: approved for implementation. Decisions: **strict matrix alignment** · **SuperAdmin holds all permissions (explicit grants)** · **Support gets partial-only refunds** · **Upload flows = product gallery + blog cover/editor + team portraits** (no avatars, no media library) · **Prescription PDF generation built** · **Registration clinical consents persisted**.

---

## Executive summary of root causes

| # | Area | Root cause (evidence) |
|---|---|---|
| 1 | Authorization | A complete permission matrix (42–43 permissions) is seeded but **never enforced** — the only 2 `@Permissions()` routes (`SettingsController`) are shadowed by duplicate `@Roles` routes in `AdminController` (`app.module.ts` module order). Everything else uses `@Roles()` (61+ sites) or hardcoded JWT-snapshot role checks in services. Plus: a dead questionnaire POST route with a class-level `@Public` bypass (500s today, unauthenticated-write hazard tomorrow), `@RequireAuthOnly` skipping email-verification/staff-MFA gates, an impersonation session that loses its claims on refresh, and a public `/feature-flags` leak. |
| 2 | Cookie consent | `cookie-consent.tsx` `save()` never syncs the in-memory checkbox state → reopening preferences shows stale unchecked boxes and **overwrites the stored choice**; a floating pill is rendered permanently (the "fixed side element"); the footer "Cookie preferences" link points to `/cookie-policy` which contains **no control**; and nothing in the app reads consent (no analytics exist). |
| 3 | Products/Inventory | Schema is actually correct (`inventory.variant_id` UNIQUE FK). The disconnect is **seeded-data asymmetry**: `seed-products.ts` only creates inventory rows behind a `CREATE_INVENTORY` env flag that nothing ever sets, while an older seed generation left 5 products holding the only inventory rows; the Inventory list uses an INNER JOIN (untracked variants invisible) while Products lists everything newest-first; and `createProduct` creates no variant/inventory row at all. No stock ledger, no reservation, no restore on cancel/refund, and a mixed-cart double-decrement on dispense. |
| 4 | S3/Uploads | The storage layer is solid (validation, public/private prefixes, signed reads) but the **entire UploadController is dead UI-wise** — zero `<input type="file">` in either app; product gallery, blog cover, team portraits all unreachable; web profile save is a mock (no `PATCH /auth/me` exists); the prescription-PDF link is dead (nothing generates PDFs). |
| 5 | Addresses (UK) | Checkout **never sends** `shippingAddress` to `/payments/intent` → `orders.shipping_address` is NULL for every order → patients see "No shipping address provided" and pharmacists can't fulfil. The "Set as Default" button calls a **nonexistent endpoint** (`PATCH /auth/me/addresses/:id/default`). No DB guarantee of one-default-per-user (non-transactional clear-then-insert). Country chaos: DB default `'UK'`, web sends `'GB'`, API accepts `'United Kingdom'` which overflows `varchar(2)` → 500. Update path computes then **discards** postcode normalization. Three divergent London validators (account page's accepts `E`/`N`/`W`-prefixed non-London postcodes). |

---

## Phase 0 — Shared foundations (everything depends on this)

1. **`packages/types/src/address/address.schema.ts`** (new): single UK address Zod schema — `line1` trim 1–100, `line2?` ≤100, `city` 1–100, `county?` ≤100, `postcode` (transform: trim/collapse-whitespace/uppercase/single-space + full UK regex with realistic letters), `country: z.literal("GB")`. Reused by API (`ZodValidationPipe`), payments DTO, and both web address forms.
2. **`packages/utils/src/address/london-postcode.util.ts`**: split into `validateUkPostcode` (proper UK validation + normalization, table-tested) and `isLondonPostcode` (zone check layered on top; add missing `TW6` Heathrow; anchor prefix matching to stop phantom outwards like `E77`/`N1P`; postcodes.io lookup gets a timeout and a truthful 404 path). Account page's duplicated regex/prefix list is deleted in favour of this.
3. **`packages/database/src/rbac-matrix.ts`** (new): single permission-matrix module consumed by **both** `seed-dev.ts` and `seed-prod.ts` (removes dev/prod drift). Grants updated: add `users:impersonate`; SuperAdmin granted **every** permission explicitly; matrices otherwise aligned to the resolved intent (Doctor-only clinical review, Support `orders:refund_partial`, Pharmacist `products:manage` etc.).
4. **Migrations** (all additive/non-destructive, drizzle-generated + hand-checked SQL):
   - `M1 addresses`: dedupe any duplicate default flags (keep earliest) → partial unique index `user_addresses(user_id, type) WHERE is_default`; data migration `country 'UK'→'GB'`; column default → `'GB'`.
   - `M2 inventory`: new `inventory_movements` ledger (`variant_id` FK, `delta`, `quantity_before`/`quantity_after`, `reason`, `source_type`+`source_id`, `actor_id`, `created_at`; unique `(source_type, source_id, variant_id)` for idempotency); `inventory.reserved_quantity int NOT NULL DEFAULT 0` (+ CHECK ≥ 0); **backfill** an inventory row (qty 0, threshold 10) for every variant missing one.
   - `M3 consents`: new `user_consents` table (`user_id` FK, `consent_type`, `granted`, `version`, `created_at`).
   - `M4 rbac data`: insert `users:impersonate` permission + SuperAdmin full-grant rows idempotently (for DBs that won't be re-seeded).

---

## Phase 1 — Authorization architecture

New decoration model: existing machinery kept (`PermissionsGuard`, `@Permissions`, `@Roles`, `@RequireAuthOnly` all stay; no new frameworks).

1. **Guard improvements** (`permissions.guard.ts`):
   - Attach resolved effective permissions to `request.user` (`currentUser.permissions`) so services can do permission-aware ownership decisions (staff bypass etc.) without stale JWT roles.
   - Apply email-verification / must-change-password / staff-MFA gates to `@RequireAuthOnly` routes **except a small documented allowlist** (`GET /auth/me`, `change-password`, `logout(-all)`, MFA setup/enable, `csrf-token`, `refresh`, DSAR read) so users can't be locked out of self-recovery while unverified users can no longer create consultations/payments.
2. **Route migration** (`AdminController` 61 routes, `upload.controller` 6, `orders.controller` 2, `payments.controller` 1, `consultation.controller` 2+queue, `prescriptions.controller` 1): replace `@Roles(...)` with `@Permissions("resource:action")` per the matrix. Impersonate → `@Permissions("users:impersonate")`.
3. **Behaviour changes per strict-matrix decision**:
   - `PATCH /consultations/:id/review` → `consultations:review|approve|reject|request_info` → Doctor-only (+SuperAdmin break-glass via explicit grants).
   - `PATCH /orders/:id(/status)` → `orders:manage_status` (SuperAdmin/Admin; Doctor/Pharmacist lose it).
   - `GET /admin/feature-flags` → `feature_flags:read` (SuperAdmin only).
   - Product writes → `products:manage` → **Pharmacist gains** product management (both seeds grant it; admin UI already allows Pharmacist — aligns all three layers).
4. **Service-level fixes**:
   - `orders.controller` staff bypass: replace JWT-snapshot role check with `currentUser.permissions.includes("orders:read")` (Support included — fixes its list-vs-detail inconsistency).
   - `prescriptions.service` visibility: permission-driven; Support gains `prescriptions:read` per matrix.
   - `admin.service.getConsultationById`: omit patient `medicalHistory` unless caller holds `medical:read` (SuperAdmin/Doctor) — closes the Admin medical-data overreach.
   - `SessionService.refresh`: carry `isImpersonated`/`impersonatedBy` claims; block impersonate-while-impersonating.
   - Support refunds: `POST /payments/refund/:orderId` requires `orders:refund` **or** `orders:refund_partial`; service enforces: `orders:refund` → full or partial; `orders:refund_partial`-only (Support) → partial only (amount < paid − refunded).
5. **Security fixes**: delete the dead guard-bypassed `POST /questionnaire/:consultationId/answers` (scope `@Public` to the GET only); scope `DELETE /admin/upload/media` to `public/*` prefixes + audit log; product-image upload verifies the product exists; `GET /feature-flags` returns `{key, enabled}` only (web consumes exactly that); upload product/blog/team endpoints move to `@Permissions`.
6. **New small endpoints** (fill genuine gaps): `PATCH /auth/me` (profile update — unblocks the mocked web profile save), `PATCH /auth/me/addresses/:id/default` (transactional), `POST /admin/users/:id/reset-password` (`users:manage`, triggers existing reset-email flow, audited), `GET /admin/orders?userId=` support (fixes dead admin UI link), `GET /auth/me` response gains `permissions: string[]`.
7. **Settings shadowing**: delete the duplicate `admin/settings` routes from `AdminController` → `SettingsController` (`@Permissions("settings.read"/"settings.update")`) becomes live.
8. **Frontend alignment** (`apps/admin`): sidebar + `AuthGuard` switch from role lists to **permission keys** (from `/auth/me.permissions`); remove dead UI calls/fields (`metadata`/`mfaEnabled` on user PATCH); wire reset-password button; users detail page per-permission sections.

---

## Phase 2 — Cookie consent rebuild

1. **`apps/web/src/lib/consent.ts`** (new): single source of truth — versioned shape `{version:1, status:"accepted"|"rejected"|"custom", analytics, marketing, updatedAt}`; `readConsent()`/`saveConsent()`/`subscribeConsent()`; persisted to localStorage **and** a first-party `excelrx_consent` cookie (~13 months) so SSR/middleware and future tooling can read it; all I/O try/catch with in-memory fallback (blocked-storage browsers no longer wedge the banner open).
2. **`cookie-consent.tsx` rewrite**: state **derived** from storage (no stale checkbox state — the overwrite bug is gone); `mounted` gate so nothing renders pre-hydration (no pill flash); banner only for undecided visitors; **floating pill removed**; reopening via the footer "Cookie preferences" link → `/cookie-policy` embedding the preference panel (the policy page already promises this control), plus a custom-event listener (`excelrx:open-consent`) so the footer link on any page can also open the banner directly.
3. **`providers.tsx`**: minimal `ConsentProvider` exposing consent state so any future analytics scripts gate on `consent.analytics`; cookie-policy copy corrected (removes the false "shopping-cart cookies" claim, documents the strictly-necessary cookies: `refresh_token`, `csrf_token`, consent cookie; Sentry classified as necessary/PII-scrubbed).
4. **E2E**: new `apps/web/e2e/consent.spec.ts` (first visit → accept → reload/navigate → reject → reopen preferences → change → reload; verifies both persistence and banner absence).

---

## Phase 3 — Inventory ↔ Product reconciliation & stock lifecycle

1. **Data healing** (M2 backfill) + **`listInventory` LEFT JOIN** from `product_variants` with `COALESCE` (untracked variants become visible/manageable; dashboard low-stock counts the full universe).
2. **`seed-products.ts`**: remove the `CREATE_INVENTORY` gate — inventory rows always created (`onConflictDoNothing` keeps it idempotent).
3. **Product create UX** (`apps/admin` products page): composite create flow — product fields **+ first variant (strength/pack/price) + initial stock** in one guided modal calling existing endpoints (no API contract change); dead `imageUrl` state removed (gallery lives in Phase 4).
4. **Stock lifecycle** (single write path via a new inventory movement helper writing ledger rows):
   - **Reserve**: `POST /payments/intent` — guarded `UPDATE inventory SET reserved_quantity += :n WHERE variant_id=:v AND quantity - reserved_quantity >= :n` (+ `reservation` movement). The existing "Only N in stock" guard now checks **available** (quantity − reserved).
   - **Convert**: payment success → `quantity -= n`, `reserved -= n` (+ `payment_deduction`, OTC only; POM deferred to dispense as today).
   - **Release**: cancel before payment, `payment_failed` webhook, non-stock status transition to cancelled → `reserved -= n` (+ `reservation_release`).
   - **Restore**: cancel of a paid order → `quantity += n` for already-deducted items (+ `cancellation_restore`). **Refunds intentionally do NOT restock** (UK medicines non-returnable policy, stated at checkout); admin manual adjustment with reason covers returns.
   - **Dispense fix**: same guarded decrement as payments (no `GREATEST` clamp), **skips OTC items already deducted at payment** (fixes mixed-cart double-decrement), POM items deduct here.
   - Idempotency via movement `(source_type, source_id, variant_id)` uniqueness.
5. **`updateInventory`** persists the UI's `reason` (schema extended), writes before/after movement rows; `getInventoryHistory` reads the **ledger** instead of reconstructing from audit logs; audit-action constant unified (`admin.inventory_updated`).
6. **Consistency fixes**: `createProduct` stops dropping `classification` (and derives `isPrescriptionOnly` from it: POM → true); variant-status Zod enums unified (`active|inactive|archived`) across `catalog.schema.ts`/`admin.schema.ts`; `listProducts` filters `deletedAt IS NULL`; stale **Gen-1** seed products stay but now show manageable 0 stock (no destructive deletes).

---

## Phase 4 — Upload UX + targeted UX fixes

1. **Reusable components** (`apps/admin/src/components/media/`): `ImageUploader` (click/drag-drop, client MIME/size pre-validation, progress via XHR, preview, replace, remove, error/retry states, accessibility) + `api-client.ts` gains multipart support (Content-Type override). No new dependencies.
2. **Product image gallery** (`products/[id]` page): new Media section — list `product_images`, upload (→ existing `POST /admin/upload/product/:id/image`), edit alt text/order, delete (`DELETE /admin/upload/product/image/:id` deletes S3 object + row). Storefront gallery immediately benefits.
3. **Blog**: cover-image upload + preview on create/edit forms (`POST /admin/upload/blog/:postId/image`); `markdown-editor.tsx` image button uploads via `POST /admin/upload/media` (folder `blogs`) instead of inserting `example.com`.
4. **Team portraits**: upload on admin `users/[id]` when user is doctor/pharmacist (`POST /admin/upload/team/:memberId/photo`); new public `GET /team` endpoint (public-safe fields + resolved portrait URL); web `about`/`home` switch from hardcoded constants to it.
5. **Prescription PDF** (per decision): generate on doctor approval (pdfkit → `private/prescriptions/rx-{…}.pdf`, `pdfUrl` = key, mirroring `invoice.service.ts`); `GET /prescriptions/:id/pdf` → presigned URL with patient-ownership/staff-permission checks; web consultation link wired to it.
6. **UX fixes list** (real ones only): web profile save → real `PATCH /auth/me`; `account/orders/[id]` invoice error → inline message (remove dead `invoiceUrl` state + `alert()`); replace remaining native `confirm()`s with the existing `ConfirmDialog`; admin order detail: structured shipping-address editor (validated by the shared schema; prefilled from patient's default address when order snapshot is null).

---

## Phase 5 — UK address system & checkout

1. **Canonical country = `GB`** everywhere: shared schema literal, API allowlists reduced to `GB`, DB default `'GB'` + data migration (M1). The `"United Kingdom"`-overflows-`varchar(2)` 500 disappears.
2. **Default-address integrity**: transactional `setDefaultAddress` (clear+set in one tx) backing `PATCH /auth/me/addresses/:id/default`; create/update paths made transactional; partial-unique index as the DB guarantee; delete promotes the next address as default; explicit `desc(isDefault)` ordering.
3. **Validation**: `POST/PATCH /auth/me/addresses` adopt the shared Zod schema (proper 400s instead of DB 500s); **`updateAddress` normalization bug fixed** (writes `formattedPostcode`); postcode util upgraded per Phase 0.
4. **Checkout root-cause fix** (`checkout/page.tsx`): selected/prefilled address sent as `shippingAddress` (+ billing) in `POST /payments/intent` (API already validates/snapshots it — DTO reused from the shared schema); `confirmCardPayment` passes `shipping`; webhook backfills `orders.shipping_address` from `pi.shipping` if still null; load effect keyed on `user?.id` + dirty-guard (no more mid-checkout form wipes); saved-address fetch failures surface an inline error instead of silently switching to "new"; post-payment address save becomes a pre-confirm synchronous step with visible failure handling; country stays hardcoded GB; county collected consistently; account page town/county fields become editable and use the shared validator (no more "E matches Exeter" false-accepts).
5. **Order detail**: web `account/orders/[id]` Address type aligned to the snapshot shape (`name/line1/line2/city/county/postcode/country`) — fixed rendering; API may pre-parse the JSON once.
6. **Stale e2e spec**: `checkout.spec.ts` rewritten for the real custom form (preselection, persistence, London gating); phantom `AddressElement` expectations removed (custom form kept — it carries the London-zone + lookup UX `AddressElement` lacks).

---

## Phase 6 — Cross-layer consistency, docs, regression

- `packages/types` ↔ DTO ↔ DB sweep for touched domains (addresses, inventory, variants, blog metadata, consents); remove dead code (orphaned `notification-preferences.tsx`, dead imports).
- Registration flow: web sends 3 consent booleans → register DTO requires terms+dataProcessing → `user_consents` rows + audit entry.
- Docs: README (remove phantom `cms` app ref, correct cookie/consent + profile claims), `docs/tasks.md` corrections (marketing-vs-cookie-banner conflation), docs updated where behaviour changed (refunds/restock policy).
- Final regression grep sweep over `roles|permissions|consent|inventory|reserved|uploads|addresses` for stale call sites.

---

## Testing plan

**API (Jest — current 12 suites/59 tests must stay green, plus new):**
- `permissions.guard.spec.ts`: Roles/Permissions/RAO semantics, allowlisted gates, permission attachment.
- Authorization matrix specs per module: all 6 roles × key endpoints (allowed/denied), self vs cross-user IDOR on orders/consultations/prescriptions/addresses/support/DSAR, role-escalation attempts (`PATCH /admin/users/:id` self-roles, non-SuperAdmin granting SuperAdmin), impersonation (grant, refresh-claim carryover, chain block, stop).
- Address: CRUD, default switching/concurrency semantics, delete-promote, postcode table tests (accept `SW1A 1AA`, `M1 1AA`, `B33 8TH`, `CR2 6XH`, `DN55 1PT`); reject `INVALID`/`12345`; normalization on create **and** update; GB-only country.
- Inventory: create-product→variant→row, reserve/check-available, pay→deduct, cancel→restore, dispense (POM-only, no double-decrement), refund = no restock, movement-ledger idempotency.
- Payments: Support partial-only refund, Admin full refund, over-refund rejection.
- Registration consents persisted; settings routes served by SettingsController.

**Web (Playwright):** new `consent.spec.ts`, rewritten `checkout.spec.ts`; note: requires running stack + Chromium (verify availability; otherwise report honestly as NOT RUN).

**Verification at the end:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` (all run; statuses reported truthfully), plus DB migration validation against the dev database.

---

## Main risks / notes

- Strict-matrix alignment intentionally changes behaviour (Admin loses clinical review; Doctor/Pharmacist lose order-status edits; Pharmacist gains product management; Admin loses flag read) — per approved decision.
- Reservation release for abandoned `payment_pending` PaymentIntents relies on explicit triggers (failure webhook/cancel); an idle-sweep job is documented as remaining risk unless a scheduler exists.
- E2E execution depends on Playwright browsers being installed in this environment.
- Dev DB content changes (GB normalisation, inventory backfill) are non-destructive; a `pnpm db:setup` reset also produces a clean state.
