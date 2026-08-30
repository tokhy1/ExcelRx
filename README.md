# ExcelRx — UK Online Pharmacy

A UK-only online pharmacy platform (Next.js web + admin, NestJS API, PostgreSQL, MinIO, MailHog). Prescription treatments are released only after a GMC-registered doctor review; OTC products can be purchased directly.

> **Local development only.** AWS services (RDS, S3, SES) are replaced by Docker Compose equivalents. Swap `.env` values to go to production later.

## Prerequisites

- **Node.js** >= 22
- **pnpm** >= 10 (`npm i -g pnpm`)
- **Docker Desktop** (for Postgres, MinIO, MailHog)

## Quick start

```bash
# 1. Start infrastructure (Postgres, MinIO, MailHog)
pnpm docker:dev

# 2. Install dependencies
pnpm install

# 3. Push schema + seed dev data (creates admin, doctors, patients, products, blog, sample orders)
pnpm db:setup

# 4. Run all apps (web :3000, api :4000, admin :3001)
pnpm dev
```

## Local URLs

| Service | URL |
| :--- | :--- |
| Web (storefront) | http://localhost:3000 |
| API | http://localhost:4000/api/v1 |
| Admin panel | http://localhost:3001 |
| MinIO console | http://localhost:9001 (minioadmin / minioadmin) |
| MailHog (email) | http://localhost:8025 |
| PostgreSQL | localhost:5432 (postgres / postgres / excelrx) |

## Test accounts (seeded)

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `testadmin@excelrx.co.uk` | `Admin123!@#` |
| Doctor | `dr.smith@excelrx.co.uk` | `Doc123!@#` |
| Pharmacist | `pharm.davis@excelrx.co.uk` | `Pharm123!@#` |
| Support | `support@excelrx.co.uk` | `Supp123!@#` |
| Patient | `customer1@example.com` … `customer5@example.com` | `Pass123!@#` |

## Useful scripts

```bash
pnpm db:seed-dev        # re-seed dev data
pnpm db:seed-storage    # upload sample product images to MinIO
pnpm db:create-admin    # create a super-admin
pnpm typecheck          # type-check all apps/packages
pnpm lint               # lint all apps/packages
pnpm test               # run all unit/integration tests (API = Jest)
pnpm build              # production build (turbo)
```

## Testing

- **Unit & integration (API):** `pnpm --filter @excelrx/api test` (Jest). Includes service unit tests, an HTTP integration suite (`/health`, `/ready`, `/feed.xml`).
- **End-to-end (Web):** `pnpm --filter @excelrx/web exec playwright test` (Playwright). Requires the stack running (`pnpm dev`) and `npx playwright install chromium`. Specs live in `apps/web/e2e/` (auth, checkout, accessibility/axe, visual).

## Compliance notes

This is a UK pharmacy: addresses and deliveries are restricted to the United Kingdom (the checkout `AddressElement` is locked to `GB` and the API rejects non-UK addresses). GPhC/MHRA registration, VAT treatment (0% prescription / 20% OTC), and a granular consent + DSAR flow are built in. See `docs/tasks.md` for the full phase plan.
