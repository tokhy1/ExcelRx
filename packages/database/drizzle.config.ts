// Load environment files from the REPO ROOT (not necessarily CWD, since this
// file is invoked from `packages/database` while env files live at repo root).
// Precedence: .env.local overrides .env. dotenv silently skips missing files.
import * as path from "node:path";
import * as dotenv from "dotenv";
const repoRoot = path.resolve(__dirname, "../..");
dotenv.config({ path: path.resolve(repoRoot, ".env") });
dotenv.config({ path: path.resolve(repoRoot, ".env.local") });

import { defineConfig } from "drizzle-kit";

/**
 * Drizzle-kit configuration (used by `db:generate`, `db:push`, `db:migrate`).
 *
 * SECURITY: DATABASE_URL must come from the environment — no hardcoded
 * `postgres:postgres@localhost` fallback, to prevent accidentally running
 * migrations against the wrong database.
 *
 * For local dev, copy `.env.example` → `.env.local` at the repo root and set
 * DATABASE_URL before running `pnpm db:generate`.
 */
const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error(
    "DATABASE_URL is required. Set it in .env.local at the repo root before running drizzle-kit.",
  );
}

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url,
    // AWS RDS requires SSL — drizzle-kit push would fail with
    // "no pg_hba.conf entry ... no encryption" without this.
    ssl: process.env.NODE_ENV === "production" ? "require" : false,
  },
  verbose: true,
  strict: true,
});
