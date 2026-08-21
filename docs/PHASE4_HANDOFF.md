# ExcelRx — Phase 4 Handoff & Project Summary

> **Purpose:** Complete context for a new agent/chat to execute **Phase 4 (Polish & Compliance)** without repeating mistakes.
> **Last updated:** 2026-08-21
> **Branch:** `phase3/admin` (Phase 3 committed, NOT pushed) — latest `9111b4a` (+ fixes `63b1897`, `abdc148`, `672da60`).

---

## 0. TL;DR for the next agent

- **Phase 3 is COMPLETE, committed, and runtime-verified (2026-08-21, 0 errors across all roles).** Do **not** redo it.
- Your job is **Phase 4** (Polish & Compliance) — see `docs/final-remediation-plan.md` §6.
- **Read §4 (Critical operational gotchas) before touching the database or schema** — several non-obvious traps will waste hours or break the dev DB.
- Source of truth for the work: `docs/final-remediation-plan.md` (the remediation plan) and `docs/tasks.md` (tracking).
- **How to build full understanding:** read this file → read `docs/final-remediation-plan.md` §1.5 (Phase 3 Completion Status) + §6 (Phase 4 scope) → skim `packages/database/src/schema/*.ts` → run the typecheck/test gates in §5. This file gives the mental model and guardrails; the *code* is authoritative.
- **No document can guarantee zero bugs.** This file exists to (a) give the from-scratch mental model, (b) prevent the known operational traps in §4, and (c) scope Phase 4 correctly. The next agent must still verify every change with `typecheck` + `jest` + (where feasible) a runtime check, and must not run `db:migrate` on the dev DB (§4.1).

---

## 1. What ExcelRx is

A UK-regulated **online pharmacy / prescription platform** (Next.js storefront + NestJS API + Next.js admin dashboard), built as a **pnpm monorepo** with a **PostgreSQL** database accessed via **Drizzle ORM**.

### Workspace layout
| Path | What |
|------|------|
| `packages/database` | Drizzle schema, migrations, seeds (`@excelrx/database`) |
| `packages/types` | Shared Zod/DTO types (`@excelrx/types`) |
| `packages/utils` | Shared utilities (`@excelrx/utils`) |
| `packages/email` | Email sending (`@excelrx/email`) |
| `packages/config` | Shared config (`@excelrx/config`) |
| `apps/api` | **NestJS** backend — port **4000**, routes under `/api/v1` |
| `apps/web` | **Next.js** patient storefront — port **3000** |
| `apps/admin` | **Next.js** admin dashboard — port **3001**, `basePath: /admin` |

> `apps/admin` is a **separate app** from `apps/web`. Do not confuse the two.

### Infra (Docker)
The dev stack is defined in **`docker/docker-compose.dev.yml`** (not at repo root). Root scripts wrap it:
- `pnpm docker:dev` → `docker compose -f docker/docker-compose.dev.yml up` (starts postgres, api, web, admin, nginx, minio, mailhog).
- `pnpm docker:build` → rebuilds images (use this — the prebuilt images are **stale**, built before the latest code).
- `pnpm docker:down` → tear down (`-v` not included; data volume persists).
Container names: `excelrx-dev-postgres`, `excelrx-dev-api`, `excelrx-dev-web`, `excelrx-dev-admin`, `excelrx-dev-nginx`, `excelrx-dev-minio`, `excelrx-dev-mailhog`, `excelrx-dev-db-migrate`.
- Postgres publishes `5432 → localhost:5432`.
- **Two runtime modes** (see `.env.example`): *Docker containers* (compose overrides hostnames to service names `postgres`/`minio`/`mailhog`/`api`) vs *host machine* (`pnpm dev`, apps reach Docker services via `localhost`). The repo's `.env.local` uses `localhost` hostnames → host mode.

### Key credentials (from `docs/final-remediation-plan.md` §8)
- Admin login: `admin@excelrx.com` / `admin123` (SuperAdmin)
- Stripe test card: `4242 4242 4242 4242`

---

## 1b. Architecture & domain primer — understand the project from the ground up

Read this before writing any code. Verify specifics against `packages/database/src/schema/*.ts`.

### 1b.1 Topology
- **One Postgres database**, shared by all three apps.
- `apps/api` (NestJS, `:4000`) is the **only** backend. It owns all business logic, auth, and DB access.
- `apps/web` (Next.js, `:3000`) = patient/public storefront. Server-rendered pages call the API at `/api/v1`; the home page is rendered from the CMS `Home` page (`cms_pages` slug `home` + `cms_blocks`).
- `apps/admin` (Next.js, `:3001`, `basePath: /admin`) = internal dashboard for SuperAdmin/Admin/Doctor/Pharmacist/Support.
- `nginx` routes `/api/*` → `/api/v1/*`. Don't hardcode `/api/v1` paths inconsistently.

### 1b.2 Domain model (entities & key relationships)
- **Identity & access**: `users` → `user_roles` → `roles` (SuperAdmin, Admin, Doctor, Pharmacist, Support, Customer) → `role_permissions` → `permissions`. Auth = JWT in an **httpOnly cookie with `Path=/`** (this cookie-path fix was a Phase 3 item — preserve it). `doctors` links a user to clinical actions. `sessions`, `refresh_tokens`, `mfa_recovery_codes`, `password_resets`, `user_devices` support auth.
- **Catalog**: `categories` (self-referential `parent_id`, hierarchical) → `treatments` (`status` active/inactive) → **`treatment_products` (join table)** ↔ `products` (`is_prescription_only`) → `product_variants` (sku, price, compare_at_price) → `inventory` (quantity, low_stock_threshold).
- **Clinical / consultations**: `consultations` (patient_id, doctor_id, treatment_id, `status`: pending/reviewing/approved/rejected/info_required) → `doctors`. `questionnaire_templates` → `questionnaire_questions` (with `flag_rules`: reject/refer/info_required) → `questionnaire_responses` → `questionnaire_answer_audit` (FK cascade). Flag evaluation auto-routes consultations.
- **Prescriptions & pharmacy**: `prescriptions` (linked to consultation/order) → doctor approves → pharmacist dispenses (decrements `inventory`). This flow must stay end-to-end.
- **Orders & payments**: `orders` (user_id, consultation_id, `status`: paid/processing/dispensed/shipped/delivered; `subtotal`/`shipping_fee`/`discount_total`/`vat_total`/`total` in GBP) → `order_items` → `order_status_history`. Payments via **Stripe**; the webhook must be **idempotent** (updates payment/order state exactly once). **Coupons/discounts model was removed** — `discount_total` is now only used by seed demo data, not a coupon engine.
- **CMS & content**: `cms_pages` (slug, `content` JSON, status) → `cms_blocks` (hero, faq, …). `seo_metadata` (entity_type + entity_id). `blog_posts` → `blog_categories`, `blog_tags`, `blog_post_tags` (with `reading_time_minutes`).
- **Compliance/observability**: `audit_logs` (actor, action, entity), `feature_flags` (full GET/POST/PATCH/DELETE CRUD — verify before changing the admin flags UI).
- **Uploads**: `upload.controller` validates files by **magic number** (Phase 3 security fix) and stores in MinIO.
- **Removed (do NOT recreate)**: `coupons`, `coupon_usage`, `cms_menus`, `cms_menu_items`, `reviews` — see §2.

### 1b.3 Request & auth flow (the contract to preserve)
1. Web/Admin (browser) → API `/api/v1/...` with the JWT cookie.
2. API guards (`RequireAuthOnly`, etc.) validate the cookie; `CurrentUser`/`JwtPayload` inject the user.
3. **Backend authorization is the source of truth for RBAC.** Frontend role/action *visibility* must match backend policy (this mismatch was a Phase 3 bug — keep them aligned).
4. Responses use DTOs (Zod-validated); errors go through `HttpExceptionFilter`.

### 1b.4 Shared-packages rule (easy to trip on)
Apps import `@excelrx/database`, `@excelrx/types`, `@excelrx/utils`, `@excelrx/email`, `@excelrx/config`. These resolve via **built `dist`**. After editing any package, rebuild it (§4.3) before typechecking apps, or you'll see phantom type errors.

---

## 1c. Environment & first-run setup (READ before anything else)

1. **Env file**: copy `.env.example` → `.env.local` at repo root and fill values. `.env.local` is gitignored; `.env.example` is the authoritative reference and documents every variable + the two runtime modes (Docker vs host).
2. **Required secrets — generate locally, never commit**:
   - `JWT_SECRET` = `openssl rand -hex 32`
   - `MFA_SECRET` = `openssl rand -hex 32`
   - `CSRF_SECRET` = `openssl rand -hex 16`
   - The API runs `validateEnv()` at boot and **fails fast** if any required var is missing/weak. Missing secrets are the #1 reason `pnpm docker:dev` / `pnpm api:dev` won't start.
3. **Database**: `DATABASE_URL` in host mode = `postgresql://postgres:<pw>@localhost:5432/excelrx`. Postgres must be running first (`docker start excelrx-dev-postgres`, or bring up the whole stack with `pnpm docker:dev`).
4. **Other services**: MinIO (`S3_*`, dev creds `minioadmin`/`minioadmin`, port 9000) and Mailhog (`SMTP_HOST=localhost`, port 1025). Needed for uploads/email; can be absent for pure SEO/UI work.
5. **App URLs**: `FRONTEND_URL`, `API_URL`, `ADMIN_URL`, `NEXT_PUBLIC_API_URL`. In **host mode** the web reaches the API via nginx (`http://localhost:8080/api`) or directly (`http://localhost:4000/api/v1`). Note `API_URL=http://api:4000/api/v1` in `.env.example` is the **Docker-service** value and intentionally does NOT resolve on the host — that's fine in host mode (server→server calls go through nginx or stay internal).
6. **Stripe** (test keys): `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` / `STRIPE_WEBHOOK_SECRET`. Missing → payments fail but the API still boots (warns).
7. **`FEATURE_PUBLIC_LAUNCH`** (default `false`): when `false`, the web `RootLayout` renders **only `children`** — no `Header` / `Footer` / `CookieConsent`. The site is in **pre-launch mode**. Phase 4 SEO/compliance/consent work must behave correctly in BOTH states (pre-launch and launched).
8. **First-run DB sync**: `pnpm db:setup` (= `db:push:force` + `db:seed-dev`) creates the schema and seeds. Do **NOT** use `db:migrate` on the dev DB (§4.1).

---

## 2. Phase 3 outcome (what was already done)

All **10 epics / 29 audited issues** from `docs/final-remediation-plan.md` are remediated. The final gap was closed in the last session: **removal of the dead Coupons, Reviews, and Menus features.**

### Exactly what was removed (Coupons / Reviews / Menus)
- **Schema** (`packages/database/src/schema/`):
  - Deleted tables: `coupons`, `coupon_usage`, `cms_menus`, `cms_menu_items`, `reviews` (and deleted `reviews.ts`).
  - Dropped column: `orders.coupon_code`.
  - Removed audit enums: `ADMIN_COUPON_*`, `ADMIN_CMS_MENU_*`, `ADMIN_REVIEW_MODERATED`.
  - Removed `export * from "./reviews"` from `schema/index.ts` and `src/index.ts`.
- **API** (`apps/api/src/`): removed `getProductReviews` / `createProductReview` service methods + the two catalog review endpoints (`catalog.controller.ts`, `catalog.service.ts`); cleaned admin/catalog spec mocks.
- **Web** (`apps/web/src/`): removed `getCatalogProductReviews` + `ProductReviewsResponse` from `lib/api.ts`; removed the product-detail reviews `<section>`, `RatingStars`, and `formatReviewDate` from `app/products/[slug]/page.tsx`.
- **Types** (`packages/types/src/cms/cms.schema.ts`): removed `CmsMenuSchema`, `CmsMenuItemSchema`, `CmsMenuDto`, `CmsMenuItemDto`.
- **Seed** (`packages/database/src/seed-dev.ts`): removed `seedTestCoupons()` + menu seeding.
- **Docs**: `final-remediation-plan.md` and `tasks.md` updated to mark Phase 3 complete and Phase 4 ready.

### Database state
- Synced via `db:push --force`; reseeded via `db:seed-dev`.
- Confirmed: `coupons`, `coupon_usage`, `cms_menus`, `cms_menu_items`, `reviews` and `orders.coupon_code` are **gone** from the live DB.
- A migration file **`0012_remove_dead_features.sql`** was added to reconcile migration history (see §4.2 for how it was authored).

### Verified green
- `typecheck` passes for `database`, `api`, `web`, `admin`.
- `apps/api` jest: **43 passed**.
- Grep confirms **zero** dangling references to any removed export (`CmsMenuSchema`, `couponUsage`, `seedTestCoupons`, `getCatalogProductReviews`, `cmsMenus`, `coupon_code`, `reviews` table).

### Other Phase 3 fixes already applied (PRESERVE THESE)
The feature removal was the last gap; the other 9 epics were fixed earlier in Phase 3. When doing Phase 4, **do not silently regress these** (e.g., SEO/metadata work must not break the CMS content model; compliance pages must not break RBAC):
- **Security (Epic 2)**: file uploads validated by magic number (`upload.controller`); backend authorization denies unauthorized API access for all roles; Stripe config validated at startup.
- **RBAC (Epic 3)**: admin sidebar/role visibility aligned to backend policy; the auth cookie `Path=/` fix is in place.
- **User dashboard (Epic 4)**: orders list/detail, consultations list/detail, support tickets, medical history, addresses — all wired to real API endpoints.
- **Questionnaire (Epic 5)**: create → link treatment → user submit → doctor review → approve/reject/info_required flow works end-to-end (flag_rules drive routing).
- **Treatments/Inventory (Epic 6)**: product ↔ variant ↔ treatment ↔ inventory relationships are consistent.
- **Orders (Epic 7)**: list, date filter, CSV export, status updates work.
- **CMS/Blog (Epic 8)**: structured CMS content; blog posts render with metadata + `reading_time_minutes`.
- **Flags/Audit (Epic 9)**: feature-flags full CRUD + audit logging present.

> If a Phase 4 task touches any of these areas, re-run the relevant app typecheck + `apps/api` jest afterward, and prefer extending existing flows over rewriting them.

---

## 3. Current verified state (as of handoff)

| Check | Result |
|-------|--------|
| Code references to removed features | none |
| Typecheck (all 4 apps/pkgs) | pass |
| API unit/integration tests | 43 passed |
| Live DB schema | synced, dead tables + column removed |
| Live DB seed | applied (admin user + catalog/CMS/blog/questionnaires/orders) |
| Migration history | consistent for fresh deploys (0000–0012) |
| Runtime E2E (all roles) | **PASS** 2026-08-21 — customer/doctor/pharmacist/admin dashboards + full clinical→commerce lifecycle, 0 errors |
| Docs | Phase 3 marked complete; Phase 4 marked ready |
| Git | clean; Phase 3 fixes committed on `phase3/admin` (`63b1897`, `abdc148`, `672da60`) |

---

## 3b. Runtime verification — 2026-08-21 (Phase 3 end-to-end PASS)

A full runtime smoke test of the Docker stack was performed (the gap flagged in Phase 3). **Result: 0 errors across all roles and the complete clinical + commerce lifecycle.**

### How to run the stack
```bash
pnpm docker:build && pnpm docker:dev
```
- Web: `http://localhost:8080` · Admin: `http://localhost:8080/admin` · API: `http://localhost:4000/api/v1`
- The API container uses a **bind-mounted** source tree, so code edits are picked up on `docker restart excelrx-dev-api` (Windows bind mounts don't propagate inotify, so a manual restart is required after edits).

### Test accounts (seeded by `db:seed-dev`)
| Role | Email | Password |
|------|-------|----------|
| SuperAdmin | `admin@excelrx.com` | `admin123` |
| Admin | `testadmin@excelrx.com` | `Admin123!@#` |
| Doctor | `dr.smith@excelrx.com` | `Doc123!@#` |
| Pharmacist | `pharm.davis@excelrx.com` | `Pharm123!@#` |
| Support | `support@excelrx.com` | `Supp123!@#` |
| Customer | `customer1@example.com` … `customer5@example.com` | `Pass123!@#` |

### Verified working (0 errors)
- **Customer:** addresses (add/list), consultations (create), questionnaire submit, orders (list + detail), account pages (SSR 200).
- **Doctor:** pending reviews, consultations, `PATCH /consultations/:id/review` → creates prescription.
- **Pharmacist:** prescription list, `PATCH /prescriptions/:id/dispense` → `dispensed`.
- **Admin:** `stats/dashboard`, `users`, `orders`, `consultations`, `products`, `treatments`, `categories`, `inventory`, `support-tickets`, `questionnaires`, `waitlist`, `audit-logs`, `blog/posts`, `cms/pages`, `settings`; product create; order-status transitions (e.g. `processing → dispensed` → 200).
- **Full lifecycle:** consultation → questionnaire → doctor review → prescription → pharmacist dispense → order status, all 200.
- **Web + Admin pages** load (web returns 200; admin redirects to login when unauthenticated — expected).

### Bugs found & fixed during verification (committed on `phase3/admin`)
- `63b1897` — `NotificationController`/`SupportController` were not registered in their modules → `/notifications`, `/support-tickets` 404'd. Fixed.
- `abdc148` — dev seed created the pharmacist **user** but the `pharmacists` row was missing → dispense failed "not registered as a pharmacist". Seed now inserts the row.
- `672da60` — `GET /orders/:id` 500'd for orders without a payment (`eq(refunds.paymentId, "")` bad UUID) → guarded. `POST /consultations/:id/questionnaire` 500'd on malformed question IDs → hardened to skip non-UUID inputs.

> Caveat: verification was API + SSR page-load. Full in-browser click-through of every UI element (e.g. client-side data rendering on the orders/invoice/consultation pages) was not performed; the underlying API contracts return the expected shapes.

---

## 4. CRITICAL operational gotchas (read before touching DB/schema)

### 4.1 The dev DB is **PUSH-managed, not MIGRATE-managed**
There is **no `_drizzle_migrations` table** in the dev Postgres. The DB was always synced with `drizzle-kit push`, never `migrate`.
- ❌ `pnpm --filter @excelrx/database db:migrate` **fails** on this DB (it tries to recreate already-existing tables and aborts).
- ✅ To sync schema changes here, use **`pnpm --filter @excelrx/database db:push:force`** (non-interactive; drops/adds to match schema).
- ✅ `db:migrate` is only valid on a **fresh** DB. The committed `0012` migration makes a fresh `db:migrate` produce a clean schema. Don't try to "fix" the missing tracking table unless you know drizzle-kit's hash format.

### 4.2 `drizzle-kit generate` requires a TTY
In a non-interactive shell it errors: `Interactive prompts require a TTY terminal` (`promptNamedWithSchemasConflict`). It cannot be run by an agent shell.
- If you must add a migration: either run `db:generate` in the **user's interactive terminal**, **or** hand-author it like `0012` was:
  1. `packages/database/drizzle/<idx>_<tag>.sql` (DDL).
  2. `packages/database/drizzle/meta/<idx>_snapshot.json` (derive from the latest existing snapshot, e.g. `0008_snapshot.json`, removing/adding the relevant tables/columns).
  3. Add an entry to `packages/database/drizzle/meta/_journal.json` (`{ idx, version:"7", when: Date.now(), tag, breakpoints:true }`).
- Snapshot files only exist up to `0008` (0009–0011 have none). When authoring, base the new snapshot on `0008` and remove the relevant objects.
- Use `DROP TABLE IF EXISTS ... CASCADE` / `ALTER TABLE ... DROP COLUMN IF EXISTS` for idempotency on the already-pushed live DB.

### 4.3 Apps resolve workspace packages via their BUILT `dist`
The `"types"` export condition points at built output. **If you edit a package (`database`/`types`/`utils`/`email`/`config`), rebuild it before app typecheck**, or you'll see stale/missing-type errors that look like real bugs.
- Build order: `config`, `types`, `utils`, `email`, `database`.
- Command: `pnpm --filter @excelrx/{config,types,utils,email,database} build`.

### 4.4 `grep` tool quirk
The comma-separated include glob (e.g. `*.ts,*.tsx`) **silently fails at broad repo-root scope**. Use a single extension (`*.ts`) or scope the path.

### 4.5 `apps/admin` vs `apps/web` (don't confuse them)
Admin dashboard code is under `apps/admin/src/app/(dashboard)/...`. The "fixed nav" header is in the web app; menus were removed there too.

### 4.6 Docker / DB must be running for any DB work
- `docker start excelrx-dev-postgres` (publishes `5432 → localhost:5432`). The container may be stopped between sessions — restart it before DB commands.
- `.env.local` at repo root holds `DATABASE_URL=postgresql://postgres:<pw>@localhost:5432/excelrx`. No `.env` (only `.env.local` / `.env.example`).

### 4.7 API won't boot locally without full env
The NestJS API has **no local `.env` with its required secrets** (JWT secrets, Stripe keys, email/MinIO config). It only boots fully inside Docker. Running `pnpm --filter @excelrx/api dev` locally fails on env validation at startup — this is **pre-existing**, not a code defect. For verification, prefer the full Docker stack or rely on `typecheck` + `jest`.

---

## 5. How to run / verify

### 5.1 Pre-flight checklist (BEFORE any code change)
1. `git status` clean / on the correct branch; Docker daemon running.
2. `.env.local` present at repo root with generated secrets (§1c #2).
3. Start services: `pnpm docker:dev` (full stack) — or at minimum `docker start excelrx-dev-postgres` (+ minio/mailhog if needed).
4. Ensure schema is current: `pnpm db:setup` (push:force + seed). Skip only if you haven't changed schema AND the DB was already synced.
5. Build packages (required so app typecheck sees current types): `pnpm --filter @excelrx/{config,types,utils,email,database} build`.
6. Baseline gates (must be green before you start): `pnpm typecheck` (turbo, all packages+apps) and `pnpm --filter @excelrx/api test`.

### 5.2 Commands
```bash
# Full stack (Docker) — rebuild images if testing latest code
pnpm docker:build && pnpm docker:dev

# Or run apps on the host (needs .env.local in host mode)
pnpm dev                                   # turbo dev: api(:4000) web(:3000) admin(:3001)
pnpm --filter @excelrx/api dev
pnpm --filter @excelrx/web dev
pnpm --filter @excelrx/admin dev

# Typecheck / lint / test (turbo)
pnpm typecheck
pnpm lint
pnpm --filter @excelrx/api test

# DB (PUSH workflow — see §4.1; do NOT use db:migrate on dev DB)
pnpm db:setup                              # db:push:force + db:seed-dev
pnpm --filter @excelrx/database db:push:force   # if you changed schema
pnpm --filter @excelrx/database db:seed-dev
```
- API base path: `/api/v1`. Admin login: `admin@excelrx.com` / `admin123`.
- If the API won't boot, it's almost always a missing env var in `.env.local` (§1c #2) — check the boot log for `validateEnv()` errors.

---

## 5b. Schema inventory (what's in the DB)
Schema lives in `packages/database/src/schema/` (one file per domain):
`auth.ts` (users, sessions, refresh_tokens, mfa, passwords, devices), `rbac.ts` (roles, permissions, role_permissions, user_roles), `catalog.ts` (categories, treatments, products, product_variants, inventory, treatment_products), `commerce.ts` (orders, order_items, order_status_history, payments, prescriptions — **coupons removed**), `cms.ts` (cms_pages, cms_blocks, seo_metadata, blog_posts, blog_categories, blog_tags, blog_post_tags — **cms_menus removed**), `medical.ts` (medical_history), `questionnaire.ts` (templates, questions, responses, answer_audit), `consultation.ts` (consultations, doctors), `support.ts` (support_tickets), `system.ts` (settings, system_config), `audit.ts` (audit_logs — **coupon/menu/review enums removed**), `index.ts` (barrel).
Read these before any schema change. The DB is reached only through `apps/api` (never directly from web/admin).

---

## 6. Phase 4 scope (your actual task)

Full detail in `docs/final-remediation-plan.md` §6 "Phase 4 Readiness Assessment". All items are now **unblocked** (the Phase 3 blockers are resolved). Phase 4 work includes, but read the plan table for current status/classification of each:

- UI/UX responsive pass
- Micro-animations / transitions
- Trust signals / compliance badges
- Dynamic metadata (title/description/canonical)
- Schema.org JSON-LD
- `sitemap.xml` / `robots.txt`
- OG / Twitter card tags
- `next/image` optimization
- Core Web Vitals audit
- Security hardening (file-upload validation, etc.)
- OWASP / ZAP scan
- Compliance pages / policies (GPhC/MHRA/footer)
- Checkout medicines disclaimer
- Granular consent (registration/checkout/consultation)
- DSAR / data retention
- WCAG audit
- Saved payment methods (Stripe Elements) — moved from Phase 3 User Dashboard; store PCI-compliant card for faster repeat checkout

### 6.1 Where each Phase 4 task is implemented
| Phase 4 task | Primary location(s) |
|-------------|----------------------|
| UI/UX responsive pass | `apps/web/src/**` (Tailwind classes, components), `apps/admin/src/**` |
| Micro-animations / transitions | `apps/web/src/components`, `apps/web/src/app/**` |
| Trust signals / compliance badges | `apps/web/src/components` (header/footer/trust sections), marketing blocks |
| Dynamic metadata (title/desc/canonical) | `apps/web/src/app/layout.tsx` (root `Metadata`) + per-page `export const metadata` / `generateMetadata` in `products/[slug]`, `treatments/[slug]`, `blog/[slug]`, `[slug]` (CMS page). Source data: `seo_metadata` table + CMS content |
| Schema.org JSON-LD | New components in `apps/web/src/components` (Organization, Product, BlogPosting, FAQPage) injected per page |
| `sitemap.xml` / `robots.txt` | Create `apps/web/src/app/sitemap.ts` + `apps/web/src/app/robots.ts` (Next.js Metadata routes); enumerate treatments/products/blog/cms pages (via API or a server query) |
| OG / Twitter cards | `apps/web/src/app/layout.tsx` `openGraph` + `twitter` + per-page; images from `seo_metadata.og_image_url` |
| `next/image` optimization | Replace `<img>` with `next/image` across `apps/web`; set `next.config` `images.remotePatterns` for MinIO; ensure uploaded/CMS images carry dimensions |
| Core Web Vitals | Measure via Lighthouse; optimize fonts/images in `apps/web` |
| Security hardening | `apps/api/src/main.ts` (helmet — CSP currently disabled; CORS); extend rate limits; `upload.controller` (magic-number validation already done) |
| OWASP / ZAP scan | Verification only (run after a stable deploy) — not a code change per se |
| Compliance pages / policies | CMS pages `privacy-policy`, `terms` (seeded) + new GPhC/MHRA content; admin UI `apps/admin/src/app/(dashboard)/cms/pages`; add pages via CMS |
| GPhC/MHRA/footer | `apps/web/src/components/footer.tsx` + compliance copy |
| Checkout medicines disclaimer | `apps/web/src/app/checkout/page.tsx` + product/treatment pages |
| Granular consent | `apps/web/src/components/cookie-consent.tsx` (exists) — extend with preference storage (consider a consent endpoint/table) |
| DSAR / data retention | New backend (service + controller, e.g. in `admin.service` or a dedicated module) + policy CMS pages; possibly a data-export endpoint using `users`/`audit_logs` |
| WCAG audit | `apps/web` + `apps/admin` a11y (focus, contrast, aria, labels); verify with axe |

### 6.2 App structure map (where the code lives)
**API (`apps/api/src`)** — controllers: `app`, `admin` (+`upload`), `auth`, `catalog`, `cms`, `consultation`, `notifications`, `orders`, `payments`, `prescriptions`, `questionnaire`, `settings`, `support`, `waitlist`. Services mirror these (plus `auth/services/*`, `email`, `storage`, `orders/invoice`). Web/Admin call these over `/api/v1`.
**Web (`apps/web/src/app`)** — `page.tsx` (home, CMS-driven), `products/`, `treatments/`, `blog/`, `checkout/`, `account/*` (orders, consultations, medical-history, addresses, support), `login`/`register`/`forgot-password`/`reset-password`/`verify-email`, `[slug]` (generic CMS page), `waitlist*`.
**Admin (`apps/admin/src/app/(dashboard)`)** — `cms/pages`, `blog/posts`, `categories`, `treatments`, `products`, `inventory`, `orders`, `consultations`, `pharmacy`, `questionnaires`, `users`, `roles/permissions` (via users), `feature-flags`, `audit-logs`, `support-tickets`, `settings`, `waitlist`, `health`.
Read the relevant file before editing it; the API is the only place that touches the DB.

**Definition of done / gate:** see plan §5 (Phase 3 Completion Gate — reuse the pattern) and §7 (Definition of Done). Each Phase 4 item should be implemented, typechecked, tested, and ideally runtime-verified before being marked complete.

> Note: A full **end-to-end runtime smoke test WAS performed on 2026-08-21** (see §3b) — all roles, dashboards, and the full clinical→commerce lifecycle pass with 0 errors. Phase 3 is verified complete and ready for Phase 4.

---

## 7. Key file map

| Concern | Location |
|---------|----------|
| Remediation plan (source of truth) | `docs/final-remediation-plan.md` |
| Task tracking | `docs/tasks.md` |
| DB schema | `packages/database/src/schema/*.ts` |
| Migrations | `packages/database/drizzle/` (SQL) + `packages/database/drizzle/meta/` (snapshots + `_journal.json`) |
| Drizzle config | `packages/database/drizzle.config.ts` (`strict: true`; requires `DATABASE_URL`) |
| Seed (dev) | `packages/database/src/seed-dev.ts` |
| API | `apps/api/src/` (catalog, admin, consultation, payments, upload, …) |
| Web storefront | `apps/web/src/` (home page driven by CMS `Home` page) |
| Admin dashboard | `apps/admin/src/app/(dashboard)/...` |
| Shared types | `packages/types/src/**` |
| Env | `.env.local` (repo root) — `DATABASE_URL=localhost:5432` |

---

## 8. Branch / commit hygiene

- Phase 3 is on branch **`phase3/admin`**, commit **`9111b4a`** (committed, **not pushed**).
- For Phase 4, create a new branch from `phase3/admin` (e.g. `phase4/seo-compliance`).
- **Do NOT `git push` without explicit user approval.**
- Keep commits focused; reference plan issue/section numbers where helpful.
- The `0012` migration commit is hand-authored — if you later run `db:generate` in a TTY, drizzle may try to re-diff from the `0008` snapshot and propose another drop migration; avoid creating duplicate migrations.

---

## 9. Open items / caveats the next agent must know

1. **Live dev DB is push-managed** (no `_drizzle_migrations`). Sync with `db:push:force`, not `db:migrate` (§4.1).
2. **`0012` migration is hand-authored** (SQL + snapshot + journal). Validated by direct execution; fine for fresh deploys.
3. **Docker images rebuilt 2026-08-21** (`pnpm docker:build`) to include the Phase 3 fix commits; container runtime verified.
4. ~~**Runtime E2E smoke test not done**~~ — **DONE 2026-08-21** (see §3b). All roles/dashboards/flows pass with 0 errors.
5. **Phase 4 and Phase 5 (Launch Prep) are not started.**

---

## 10. Known risks / fragile areas (respect these)

1. **Stale Docker images** — prebuilt images predate the latest code. Always `pnpm docker:build` before trusting container runtime for verification, or run host dev servers (`pnpm dev`).
2. **Push-managed DB** (§4.1) — never `db:migrate` on the dev DB; sync with `db:push:force`. Fresh deploys are fine.
3. **API needs full env to boot** (§1c #2) — missing secrets → `validateEnv()` fails fast. This is the usual cause of "the API won't start."
4. **`FEATURE_PUBLIC_LAUNCH=false`** — web renders only `children` (no header/footer/consent) until launched. Design Phase 4 SEO/compliance/consent to work in both states.
5. **CMS content model is load-bearing** — `cms_pages`/`cms_blocks`/`seo_metadata` drive the home page and marketing. SEO/metadata work must *extend* this model, not replace it. Don't drop columns/tables the seed or pages depend on.
6. **RBAC is enforced backend-side** — frontend visibility must match `admin.service` policy. Changing admin UI permissions without the backend check creates a security hole.
7. **Stripe webhook idempotency** — payment/order state must update exactly once; don't alter the webhook handler's idempotency key.
8. **`helmet` CSP is disabled on the API** (`contentSecurityPolicy: false`) because it serves JSON. If you enable it, scope it to JSON responses only. CORS allows `FRONTEND_URL`/`ADMIN_URL`.
9. **Cookie `Path=/`** — auth cookie-path fix; preserve it or sessions break across routes.
10. **No `sitemap.ts`/`robots.ts`/JSON-LD exist yet** — Phase 4 creates them; ensure they don't 404 in pre-launch mode and that `metadataBase` (from `FRONTEND_URL`) is set or OG/Twitter URLs break.
11. **`next/image` + MinIO** — remote images need `next.config` `images.remotePatterns` for the MinIO host, or images won't render.
12. **Shared packages resolve via built `dist`** — rebuild packages after editing them, or typecheck lies (§4.3).

---

## 11. Other documentation in this repo you MUST read

This handoff is the *entry point*, not the whole spec. Before starting real work, read these (all in `docs/`):

- **`tasks.md`** — the single richest file: **Complete Database ERD** (tables/columns by domain), **RBAC Permission Matrix**, **full API Endpoints Reference** (auth/users/catalog/consultations/orders/payments/...), monorepo folder structure, dev-vs-prod service mapping. Read this first after this handoff.
- **`SYSTEM_DOCUMENTATION.md`** — roles & permissions (6 defined roles), API-level vs UI-level enforcement, access matrix.
- **`final-remediation-plan.md`** — the source of truth for the Phase 3 work and the **Phase 4 Readiness Assessment (§6)** + **Definition of Done (§7)**. Read §6 for the current status/classification of every Phase 4 item.
- **`audit-plan.md`** — the original production audit (A1–A23 findings) that drove the whole remediation; useful context for *why* certain things are the way they are.
- **`enhanced-plan-for phace-3.md`** — alternate Phase 3 plan with epic-level breakdowns.

If anything in this handoff conflicts with those docs, trust `final-remediation-plan.md` + the actual code; flag the discrepancy.
