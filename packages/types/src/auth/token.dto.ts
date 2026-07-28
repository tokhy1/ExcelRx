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
 * Refresh-token schema — validates the optional body fallback for mobile
 * clients. Cookie-based SPA clients send the token in the HttpOnly cookie
 * instead, bypassing this schema entirely.
 *
 * Format-agnostic: tokens are currently crypto.randomUUID() but the schema
 * should not couple to that implementation detail (audit fix F15).
 */
export const RefreshSchema = z.object({
  refreshToken: z.string().min(1, "refreshToken is required").optional(),
});

export type RefreshDto = z.infer<typeof RefreshSchema>;


