import { z } from "zod";

/**
 * Shared Zod password policy used by:
 *   - register.dto.ts (registration)
 *   - token.dto.ts (password reset)
 *   - login.dto.ts (input cap only — login must accept any existing password)
 *
 * OWASP-aligned: >=8 chars, upper/lower/digit/special, max 128.
 *
 * NOTE: length validation is enforced on input; Argon2id itself has no practical
 * upper input limit, so we could raise .max() to 1024 for long passphrases —
 * but the DB column is varchar(255) for the hash, not the plaintext, so the
 * cap here only protects against pathological inputs.
 */
export const StrongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must not exceed 128 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

/**
 * Authenticated password change: current password is validated for non-empty
 * but NOT against StrongPasswordSchema (must accept whatever the user's
 * existing password is). New password enforces full policy.
 */
export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(128),
  newPassword: StrongPasswordSchema,
});

export type ChangePasswordDto = z.infer<typeof ChangePasswordSchema>;

/**
 * Banned-characters regex for free-text user-controlled strings that may be
 * interpolated into emails or shown in admin UIs. Prevents reflected HTML
 * injection (audit B18) without restricting legitimate names with accents,
 * apostrophes, hyphens, etc.
 *
 * Allowed: anything except control chars, `<`, `>`, `$`, `"`, `'`, backslash.
 */
export const NoMarkupStringSchema = (max = 100) =>
  z
    .string()
    .max(max)
    .regex(
      // eslint-disable-next-line no-control-regex
      /^[^\u0000-\u001F<>$"\\']*$/u,
      "Contains characters that are not allowed",
    );
