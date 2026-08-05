// Load environment files from the REPO ROOT (env files live at repo root even
// though this package is invoked from packages/database). Precedence:
// .env.local overrides .env. dotenv silently skips missing files.
import * as path from "node:path";
import * as dotenv from "dotenv";
const repoRoot = path.resolve(__dirname, "../../..");
dotenv.config({ path: path.resolve(repoRoot, ".env") });
dotenv.config({ path: path.resolve(repoRoot, ".env.local") });

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index";

/**
 * Database client.
 *
 * SECURITY: DATABASE_URL must be present in the environment. We deliberately
 * do NOT fall back to `postgresql://postgres:postgres@localhost:5432/excelrx`
 * because a silent fallback could connect to the wrong database in production
 * (or in CI with stale env) and obscure a missing-config error.
 *
 * `packages/database` consumers (apps/api, seed.ts, drizzle-kit) must all
 * ensure DATABASE_URL is set in their runtime environment. The NestJS API
 * additionally validates REQUIRED env vars at boot via `validateEnv()` in
 * `apps/api/src/config/env.validation.ts`.
 */
const connectionString = process.env.DATABASE_URL?.replace(/^"|"$/g, '').trim();
if (!connectionString) {
  throw new Error(
    "DATABASE_URL is required. Set it in your .env.local (see .env.example).",
  );
}
const masked = connectionString.replace(/\/\/[^@]+@/, "//***:***@");
console.info(`[database] connecting with DATABASE_URL = ${masked}`);

const client = postgres(connectionString, {
  max: 10,
  prepare: false,
  // AWS RDS requires SSL — without it you get:
  // "no pg_hba.conf entry ... no encryption"
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
  onnotice: (notice) => {
    if (process.env.NODE_ENV !== "production") {
      console.info("[postgres]", notice);
    }
  },
});

export const db = drizzle(client, { schema, logger: process.env.NODE_ENV !== "production" });

export { schema };
export type Database = typeof db;
