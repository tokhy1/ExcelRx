# ExcelRx — UK Online Pharmacy Platform

> **Status: DEMO-READY — Phases 1–5 complete.** All planned development for the local
> demo is finished (Foundation, Core Platform, Commerce & Admin, Polish & Compliance,
> and Launch Prep). The only outstanding item is the live Client Demo walkthrough
> (Day 21), and production deployment is a documented future step. See
> [`docs/tasks.md`](./docs/tasks.md) for the full phase plan and progress.

A UK-only online pharmacy platform. Prescription-only treatments are released only
after review by a GMC-registered doctor; over-the-counter (OTC) products can be
purchased directly. The platform covers the full clinical-to-commerce lifecycle:
consultation → questionnaire → doctor review → prescription → pharmacist dispensing
→ checkout → payment → fulfilment, plus a content/blog system and an admin console.

This repository is configured for **local development**: AWS services (RDS, S3, SES,
Route 53) are replaced by Docker Compose equivalents (PostgreSQL, MinIO, MailHog).
Going to production is a configuration swap, not a code change.

---

## Table of contents

- [Overview](#overview)
- [Key features](#key-features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Monorepo structure](#monorepo-structure)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Local services & URLs](#local-services--urls)
- [Test accounts](#test-accounts)
- [Environment configuration](#environment-configuration)
- [Database & migrations](#database--migrations)
- [Scripts reference](#scripts-reference)
- [Testing](#testing)
- [API overview](#api-overview)
- [Observability](#observability)
- [UK compliance](#uk-compliance)
- [Production deployment](#production-deployment)
- [Documentation](#documentation)
- [Authors & development](#authors--development)
- [License & disclaimer](#license--disclaimer)

---

## Overview

ExcelRx is a full-stack, monorepo pharmacy application built to demo a realistic
UK pharmacy workflow to a client. It is intentionally **UK-only**: shipping
addresses and deliveries are restricted to Great Britain, and VAT is handled at
0% for prescription items and 20% for OTC items.

The system distinguishes four primary user roles:

- **Patient** — browses products/treatments, completes a clinical questionnaire,
  receives a doctor's decision, and checks out with Stripe.
- **Doctor** — reviews consultations, approves/rejects/justifies prescriptions.
- **Pharmacist** — dispenses approved prescriptions.
- **Admin / Support** — manages users, orders, refunds, content, feature flags,
  and support tickets.

## Key features

**Storefront (web)**
- Product & treatment catalog with search, filtering, and category navigation
- Treatment detail pages that launch a clinical consultation
- Single-question questionnaire flow with conditional logic and safety flagging
- Checkout with Stripe Elements (Payment + Address), VAT breakdown, shipping
  calculation, and a medicines-non-returnable disclaimer
- Account dashboard: profile, addresses, orders, consultations, medical history,
  security (sessions, MFA/TOTP, recovery codes), support tickets, DSAR export
- Blog built on a custom Drizzle CMS (listing, post pages, RSS feed)

**Clinical workflow**
- Consultation state machine: pending → reviewing → approved/rejected/info_required
- Server-side blocking/flag rules that refer dangerous answers to a GP
- Append-only audit trail of questionnaire answers (revisions on step transitions)
- Doctor review queue with approve / reject / request-more-info

**Commerce & fulfilment**
- Stripe PaymentIntents + webhooks (signature-verified, idempotent)
- Order state machine (22 validated transitions) with full status history
- Full & partial refunds
- Invoice PDF generation → object storage
- VAT logic per line item (0% prescription / 20% OTC)

**Admin console (admin app)**
- Dashboard KPIs, order management (with CSV export), refund management
- User management + audit-log viewer, clinical review queue, pharmacy dispensing
  queue
- Product/treatment/category/inventory CRUD, feature-flag management, waitlist,
  support tickets, and CMS for pages/blog

**Security & compliance**
- Argon2id password hashing, JWT + refresh-token rotation with reuse detection
- TOTP MFA, device tracking, brute-force protection, HaveIBeenPwned checks
- RBAC (SuperAdmin/Admin/Doctor/Pharmacist/Support/User) enforced server-side
- CSRF double-submit contract for cookie-protected mutations
- Granular consent (no pre-ticked boxes), DSAR export/deletion, cookie policy
- UK-only address validation (country + postcode) at API and UI

## Tech stack

| Layer | Technology |
| :--- | :--- |
| Frontend (storefront) | Next.js (App Router), React, TypeScript, Zustand, Zod |
| Admin / CMS | Next.js (admin app with integrated CMS for content & blog) |
| Backend API | NestJS (modular monolith), TypeScript |
| Database & ORM | PostgreSQL, Drizzle ORM |
| Auth | Custom (JWT + refresh rotation, Argon2id, TOTP MFA) |
| CMS | Custom Drizzle CMS (`cms_pages`, `cms_blocks`, `blog_posts`, …) |
| Payments | Stripe Elements + Webhooks (test mode) |
| Email | MailHog (dev) → AWS SES (prod) |
| Storage | MinIO (dev) → AWS S3 (prod), S3-compatible SDK |
| Search | PostgreSQL full-text search |
| Monitoring | Sentry (frontend + backend, PII-scrubbed) |
| Testing | Jest (API unit + integration), Playwright (web E2E) |
| Monorepo / tooling | Turborepo, pnpm workspaces, ESLint, Prettier |
| Infra (dev) | Docker Compose (Postgres, MinIO, MailHog) |

## Architecture

The web and admin frontends call the NestJS API over HTTP. The API owns all
business logic, talks to PostgreSQL, stores files in S3-compatible storage, and
sends email via SMTP. External integrations (Stripe, Sentry) are wired with
environment variables so the same code runs locally and in production.

```
Client Browser
   │
   ├─ Next.js Web (:3000) ────┐
   └─ Next.js Admin (:3001) ──┴─► NestJS API (:4000)
                                    │
                                    ├─► PostgreSQL  (:5432)   [Docker]
                                    ├─► MinIO S3    (:9000)   [Docker]
                                    ├─► MailHog     (:1025)   [Docker]
                                    ├─► Stripe (test mode)
                                    └─► Sentry (optional, DSN-guarded)

Dev infra runs entirely in Docker Compose; production swaps Postgres→RDS,
MinIO→S3, MailHog→SES via environment variables only.
```

## Monorepo structure

```
excelrx/
├── apps/
│   ├── web/        # Next.js storefront (user frontend)
│   ├── admin/      # Next.js admin dashboard & CMS
│   └── api/        # NestJS backend API
├── packages/
│   ├── ui/         # Shared React component library
│   ├── config/     # ESLint / Prettier / TS config
│   ├── database/   # Drizzle schema, migrations, seeds
│   ├── types/      # Shared Zod schemas & TS types
│   ├── utils/      # Formatters, constants, helpers
│   └── email/      # Email templates
├── docker/
│   ├── docker-compose.dev.yml
│   └── docker-compose.prod.yml
├── docs/           # Task list, handoff, remediation plans
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

## Prerequisites

- **Node.js** >= 22
- **pnpm** >= 10 (`npm i -g pnpm`)
- **Docker Desktop** (provides PostgreSQL, MinIO, MailHog)
- A Stripe **test** account (test API keys + a webhook secret) for checkout

## Getting started

```bash
# 1. Start local infrastructure (Postgres, MinIO, MailHog)
pnpm docker:dev

# 2. Install dependencies
pnpm install

# 3. Push schema + seed dev data + upload sample images
pnpm db:setup

# 4. Run all apps (web :3000, api :4000, admin :3001)
pnpm dev
```

The stack is now running locally. Open the web app at http://localhost:3000 and
log in with one of the [test accounts](#test-accounts) below.

## Local services & URLs

| Service | URL / Address |
| :--- | :--- |
| Web (storefront) | http://localhost:3000 |
| API | http://localhost:4000/api/v1 |
| Admin panel | http://localhost:3001 |
| MinIO console | http://localhost:9001 (minioadmin / minioadmin) |
| MailHog (email) | http://localhost:8025 |
| PostgreSQL | localhost:5432 (user `postgres` / pass `postgres` / db `excelrx`) |

## Test accounts

Seeded by `pnpm db:setup`:

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `testadmin@excelrx.co.uk` | `Admin123!@#` |
| Doctor | `dr.smith@excelrx.co.uk` | `Doc123!@#` |
| Pharmacist | `pharm.davis@excelrx.co.uk` | `Pharm123!@#` |
| Support | `support@excelrx.co.uk` | `Supp123!@#` |
| Patient | `customer1@example.com` … `customer5@example.com` | `Pass123!@#` |

Test card for checkout: `4242 4242 4242 4242` (any future expiry, any CVC).

## Environment configuration

All configuration is environment-driven. Copy `.env.local` (or your env file) and
adjust. Key variables:

| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_URL` | Object storage (MinIO in dev) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email transport (MailHog in dev) |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe test-mode integration |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SESSION_SECRET`, `CSRF_SECRET` | Token/session signing (rotate for prod) |
| `SITE_URL`, `FRONTEND_URL`, `API_URL` | Public/origin URLs (used for canonical links, CORS, cookies) |
| `SENTRY_DSN` | Optional — enables Sentry error tracking when set |
| `APP_ENV` | `development` / `production` |

No production secrets are committed. Provide real values (RDS, S3, SES, live
Stripe keys) when deploying.

## Database & migrations

The schema lives in `packages/database` (Drizzle). Common workflow:

```bash
pnpm db:generate      # generate a migration from schema changes
pnpm db:migrate       # apply migrations
pnpm db:push          # push schema directly (dev convenience)
pnpm db:push:force    # force push (used by db:setup)
pnpm db:seed-dev      # seed dev data (users, products, blog, orders)
pnpm db:seed-prod     # seed production-safe baseline
pnpm db:seed-storage  # upload sample product images to storage
pnpm db:create-admin  # create a super-admin account
```

`pnpm db:setup` runs push + dev seed + storage seed in one step.

## Scripts reference

Run from the repo root (Turborepo orchestrates the workspace):

| Script | Description |
| :--- | :--- |
| `pnpm dev` | Run all apps in development |
| `pnpm build` | Production build of all apps/packages |
| `pnpm lint` | Lint all workspaces |
| `pnpm typecheck` | Type-check all workspaces |
| `pnpm test` | Run all tests (API = Jest) |
| `pnpm format` | Prettier write; `pnpm format:check` to verify |
| `pnpm clean` | Clean build artifacts |
| `pnpm docker:dev` / `docker:down` | Start / stop dev infrastructure |
| `pnpm docker:build` | Rebuild dev images |
| `pnpm docker:prod` | Start production-style compose (future) |
| `pnpm db:setup` | Push schema + seed + storage upload |
| `pnpm db:seed-dev` / `db:seed-prod` / `db:seed-storage` | Targeted seeds |
| `pnpm db:create-admin` | Create super-admin |
| `pnpm api:dev` | Run only the API |

## Testing

- **API (Jest):** `pnpm --filter @excelrx/api test`
  - Service unit tests (auth, orders state machine, payments/webhooks, inventory ledger, …)
  - HTTP integration suite (`apps/api/src/app.integration.spec.ts`) covering
    `/health`, `/ready`, and `/feed.xml` against the running Nest app.
  - Complete test suite: 16 suites, 98 tests passing with 100% success rate.
- **Web (Playwright):** `pnpm --filter @excelrx/web exec playwright test`
  - Specs live in `apps/web/e2e/` (home, auth, checkout, consent, accessibility/axe,
    visual regression). Requires the stack running (`pnpm dev`) and Chromium
    installed (`npx playwright install chromium`).
  - *Status:* specs are authored and aligned with the custom UK address and consent flows.

## API overview

Versioned under `/api/v1`. Highlights:

| Area | Endpoints |
| :--- | :--- |
| Auth | register, login, verify-email, resend-verification, forgot/reset password, refresh, `me`, sessions (list/revoke), logout/logout-all, MFA setup/enable/disable, `mfa/login-verify`, `mfa/recovery`, `csrf-token` |
| Users | `me`, update profile, addresses (list/add/patch/delete/set-default), orders, consultations |
| Catalog | treatments (list/detail), products (search/detail), categories, inventory |
| Consultations | create, get status, submit questionnaire, doctor review |
| Orders | checkout, list, detail, status update, shipping address patch |
| Payments | create PaymentIntent, Stripe webhook, confirm, refunds |
| Admin | dashboard stats, users, orders, products, variants, refunds, consultations, inventory, feature flags, waitlist, audit logs, support |
| System | `GET /health`, `GET /ready`, `GET /feed.xml` |

Error responses follow RFC 7807. Rate limits: public 100/min, authenticated
300/min, sensitive (login/reset) 10/min.

## Observability

- **Health & readiness:** `/api/v1/health` (liveness) and `/api/v1/ready`
  (checks DB, S3, SMTP connectivity) for container orchestration.
- **Structured logging:** NestJS uses a JSON logger (`apps/api/src/common/logger`).
- **Error tracking:** Sentry is wired in both API (`@sentry/node`) and web
  (`@sentry/nextjs`) via `instrumentation.ts`, guarded by `SENTRY_DSN` and with
  PII scrubbing.
- **RSS:** `GET /feed.xml` exposes the blog as an RSS 2.0 feed.

## UK compliance

Built with UK pharmacy regulation in mind (see [`docs/tasks.md`](./docs/tasks.md)
compliance matrix):

- **UK-only fulfilment:** addresses are locked to GB at the UI (custom UK address
  form with London courier delivery zone gating) and validated server-side
  (country canonicalized to GB + UK postcode format validation) in the auth,
  payments, and orders modules.
- **VAT:** 0% on prescription-only items, 20% on OTC.
- **GPhC / MHRA:** registration details, prescriber identity verification, and
  POM gating are part of the workflow.
- **UK GDPR / DPA 2018 / PECR:** explicit granular consent on registration (Terms,
  Health Data Processing, GP Notification persisted to `user_consents`), PECR
  cookie policy with category management (analytics / marketing), and DSAR
  export/deletion flow.
- **Medicines Returns & Refunds:** Medicines non-returnable policy enforced;
  refunds (partial/full) are managed without restock to prevent unsafe re-dispensing.
- **Records retention:** prescription/medical/audit/payment retention policies
  are documented.
- **PCI DSS:** card data handled by Stripe Elements (SAQ A scope).

> Compliance features are implemented at the application level; organisational
> sign-off (GPhC/MHRA registration, DPIA, pen-test) is a pre-launch responsibility.

## Production deployment

Deployment is a documented future step (see `FUTURE: Production Deployment` in
[`docs/tasks.md`](./docs/tasks.md)). In short: provision RDS / S3 / SES / EC2,
point DNS, swap `.env` to production values, deploy via Docker Compose, and flip
the `is_public_launch` feature flag. No application code changes are required to
move from local dev to production — only configuration.

## Documentation

- [`docs/tasks.md`](./docs/tasks.md) — full implementation task list, phase plan,
  and progress summary (authoritative source of status).
- [`docs/PHASE4_HANDOFF.md`](./docs/PHASE4_HANDOFF.md) — Phase 4 verification log.
- [`docs/final-remediation-plan.md`](./docs/final-remediation-plan.md) — Phase 3
  audit remediation plan.

## Authors & development

This project was jointly designed, architected, and developed by:

- **Ghanem Helal Ghanem Ahmed**
- **Mohamed Ashraf Abdelmoneam El-tokhy**
- **Mohamed Sayed Mohamed El-Sayed**

See [`AUTHORS.md`](./AUTHORS.md) and [`NOTICE.md`](./NOTICE.md) for full authorship and project attribution information. Detailed architectural contribution maps, Git history analysis, and intellectual property provenance are available in [`docs/PROVENANCE.md`](./docs/PROVENANCE.md), [`docs/IP_PROVENANCE.md`](./docs/IP_PROVENANCE.md), and [`docs/CONTRIBUTION_MAP.md`](./docs/CONTRIBUTION_MAP.md).

## License & disclaimer

This project is provided for demonstration purposes. It is **not** a substitute
for professional medical, legal, or regulatory advice. Before any real-world
operation you must complete GPhC/MHRA registration, a DPIA, security testing, and
obtain appropriate insurance. Use of Stripe, AWS, and other third-party services
is subject to their terms.
