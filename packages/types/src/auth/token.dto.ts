import { z } from "zod";
import { StrongPasswordSchema } from "./password.schema";

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
});

export type ForgotPasswordDto = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(1, "Token is required"),
  password: StrongPasswordSchema,
});

export type ResetPasswordDto = z.infer<typeof ResetPasswordSchema>;

export const VerifyEmailSchema = z.object({
  token: z.string().min(1, "Token is required"),
});

export type VerifyEmailDto = z.infer<typeof VerifyEmailSchema>;

/**
 * Refresh-token schema — was previously validated inline only via
 * `if (!refreshToken) return { error: ... }`, bypassing ZodValidationPipe
 * (audit B3 — make /auth/refresh a DoS amplifier).
 *
 * Token is a UUID v4. Pinning `.uuid()` here lets malformed payloads early-
 * exit before they reach the sha256 lookup AND gives the throttler a stable
 * shape to fingerprint.
 */
export const RefreshSchema = z.object({
  refreshToken: z.string().uuid("refreshToken must be a UUID"),
});

export type RefreshDto = z.infer<typeof RefreshSchema>;


