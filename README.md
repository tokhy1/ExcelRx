# ExcelRx — Online Pharmacy & Prescriptions

A UK-regulated online pharmacy platform with prescription workflows, doctor consultations, and pharmacy dispensing — built as a Turborepo monorepo with Next.js, NestJS, and PostgreSQL.

> **Status:** Phase 1 (Foundation) — Monorepo, DevOps & Local Infrastructure ✅

## Prerequisites

- **Node.js** ≥ 22.0.0 ([download](https://nodejs.org/))
- **pnpm** ≥ 10.0.0 — `npm install -g pnpm@10`
- **Docker Desktop** — for local database, storage, and email services

## Quick Start

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Start Local Infrastructure (Docker)

Make sure Docker Desktop is running, then:

```bash
# Start PostgreSQL, MinIO, and MailHog
docker compose -f docker/compose.dev.yml up -d

# (One-time) Create the MinIO bucket for media uploads
docker run --rm --network docker_default --entrypoint /bin/sh minio/mc:latest \
  -c "mc alias set local http://minio:9000 minioadmin minioadmin && \
      mc mb local/excelrx-media --ignore-existing && \
      mc anonymous set private local/excelrx-media"
```

### 3. Start Development Servers

From repo root (runs all apps in parallel via Turborepo):

```bash
pnpm dev
```

Or run individual apps in separate terminals:

```bash
pnpm dev --filter=@excelrx/web      # http://localhost:3000
pnpm dev --filter=@excelrx/api      # http://localhost:4000/api/v1
pnpm dev --filter=@excelrx/admin    # http://localhost:3001
```

## Local URLs

| Service                  | URL                                          |
| :----------------------- | :------------------------------------------- |
| Next.js Frontend         | http://localhost:3000                        |
| NestJS API               | http://localhost:4000/api/v1                  |
| Admin Panel              | http://localhost:3001                        |
| MinIO Console (S3)       | http://localhost:9001 (u: `minioadmin`)     |
| MailHog (Email Catcher)  | http://localhost:8025                        |
| PostgreSQL               | `localhost:5432` (u: `postgres` / p: `postgres` / db: `excelrx`) |

## Architecture

```
excelrx/
├── apps/
│   ├── web/          # Next.js 15 (App Router) — User Frontend, port 3000
│   ├── api/          # NestJS 11 — Backend API, port 4000
│   └── admin/        # Next.js 15 — Admin Dashboard, port 3001
├── packages/
│   ├── config/       # Shared ESLint, Prettier, TSConfig
│   ├── database/     # Drizzle ORM schemas & migrations
│   ├── email/        # React Email templates
│   ├── types/        # Zod schemas & TypeScript types
│   ├── ui/           # Shared React components
│   └── utils/        # Formatters, constants, helpers
├── docker/
│   ├── compose.dev.yml    # Local dev services (PostgreSQL 16, MinIO, MailHog)
│   └── init-db.sql        # Initial DB extensions (uuid-ossp, pgcrypto)
├── .github/workflows/ci.yml   # Lint → Typecheck → Test → Build
├── turbo.json           # Turborepo pipeline
├── pnpm-workspace.yaml
└── package.json
```

## Common Scripts

| Command           | Description                                     |
| :---------------- | :---------------------------------------------- |
| `pnpm dev`        | Start all apps in development mode             |
| `pnpm build`      | Build all apps for production                  |
| `pnpm lint`       | ESLint across all packages                    |
| `pnpm typecheck`  | TypeScript type-check across all packages      |
| `pnpm test`       | Run unit tests (Vitest / Jest per project)     |
| `pnpm format`     | Format all files with Prettier                |
| `pnpm clean`      | Remove build artifacts & cache                 |

## Development vs Production

| Purpose        | 🟢 Development (NOW)        | 🔵 Production (LATER)   |
| :------------- | :-------------------------- | :---------------------- |
| Database       | PostgreSQL in Docker         | AWS RDS PostgreSQL     |
| File Storage   | MinIO in Docker              | AWS S3                 |
| Email          | MailHog in Docker            | AWS SES                |
| Compute        | `pnpm dev` on localhost      | AWS EC2 + Nginx        |
| All other      | Local + test mode services   | Production AWS stack   |

The difference is just an environment variable swap — no code changes needed because MinIO is S3-compatible and MailHog speaks SMTP.

## License

Proprietary — All rights reserved.