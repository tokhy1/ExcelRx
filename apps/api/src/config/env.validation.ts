import { z } from "zod";

/**
 * Application environment validation.
 *
 * SECURITY: Sensitive secrets (JWT_SECRET, MFA_SECRET, CSRF_SECRET, DATABASE_URL)
 * have NO defaults. The bootstrap (`main.ts`) calls `validateEnv()` before
 * `NestFactory.create`, so a missing/weak secret fails fast at boot rather than
 * silently running with a publicly-known value committed to git.
 *
 * Non-sensitive local-dev conveniences (NODE_ENV, SMTP host/port, FRONTEND_URL)
 * keep dev defaults so `pnpm dev` works out of the box.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // ─── Secrets — REQUIRED, no defaults ────────────────────────────
  // 32 bytes = 64 hex chars minimum. Generate with `openssl rand -hex 32`.
  JWT_SECRET: z.string().min(64, "JWT_SECRET must be at least 64 chars (openssl rand -hex 32)"),
  // Used to AES-GCM-encrypt TOTP secrets at rest in users.mfa_secret. MUST be 32 bytes (64 hex chars).
  MFA_SECRET: z.string().min(64, "MFA_SECRET must be at least 64 chars (openssl rand -hex 32)"),
  // Used to sign double-submit CSRF tokens.
  CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 chars (openssl rand -hex 16)"),

  // ─── Database — REQUIRED, no default for prod-safe boot ────────
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required (e.g. postgresql://postgres:postgres@localhost:5432/excelrx)"),

  // ─── JWT expiry (dev defaults are fine) ─────────────────────────
  JWT_ACCESS_EXPIRY: z.string().default("15m"),

  // ─── SMTP / Email (local MailHog defaults) ─────────────────────
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  SMTP_FROM: z.string().email().default("support@excelrx.co.uk"),
  STAFF_EMAIL_DOMAIN: z.string().default("excelrx.co.uk"),

  // ─── App URLs ───────────────────────────────────────────────────
  // FRONTEND_URL is used for CORS allowlist + email verification link base.
  // ADMIN_URL is also in CORS allowlist.
  FRONTEND_URL: z.string().url().default("http://localhost:8080"),
  ADMIN_URL: z.string().url().default("http://localhost:8080"),
});

export type Env = z.infer<typeof envSchema>;

let validatedEnv: Env | null = null;

/**
 * Validates process.env against `envSchema`. Throws at boot if any required
 * secret is missing or too short — caller (`main.ts`) should let the error
 * propagate to fail-fast.
 *
 * Result is memoised; subsequent calls return the same object.
 */
export function validateEnv(): Env {
  if (validatedEnv) return validatedEnv;
  validatedEnv = envSchema.parse(process.env);
  return validatedEnv;
}

/**
 * Returns the memoised validated env, or null if `validateEnv()` has not been
 * called yet. Useful for modules that should fail lazily instead of triggering
 * validation themselves (preserves "validate once at boot" semantics).
 */
export function getValidatedEnv(): Env | null {
  return validatedEnv;
}
