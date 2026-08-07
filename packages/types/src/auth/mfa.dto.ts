import { z } from "zod";

export const MfaEnableSchema = z.object({
  totpCode: z
    .string()
    .length(6, "TOTP code must be exactly 6 digits")
    .regex(/^\d+$/, "TOTP code must contain only digits"),
});

export type MfaEnableDto = z.infer<typeof MfaEnableSchema>;

export const MfaDisableSchema = z.object({
  totpCode: z
    .string()
    .length(6, "TOTP code must be exactly 6 digits")
    .regex(/^\d+$/, "TOTP code must contain only digits"),
});

export type MfaDisableDto = z.infer<typeof MfaDisableSchema>;

export const MfaLoginVerifySchema = z.object({
  mfaToken: z.string().min(1, "MFA token is required").max(2048, "MFA token is too long"),
  totpCode: z
    .string()
    .length(6, "TOTP code must be exactly 6 digits")
    .regex(/^\d+$/, "TOTP code must contain only digits"),
});

export type MfaLoginVerifyDto = z.infer<typeof MfaLoginVerifySchema>;

export const MfaRecoverySchema = z.object({
  mfaToken: z.string().min(1, "MFA token is required").max(2048, "MFA token is too long"),
  recoveryCode: z
    .string()
    .min(10, "Recovery code must be at least 10 characters"),
});

export type MfaRecoveryDto = z.infer<typeof MfaRecoverySchema>;

/** P2 — Used by POST /auth/mfa/recovery-codes/regenerate */
export const MfaRegenerateSchema = z.object({
  totpCode: z
    .string()
    .length(6, "TOTP code must be exactly 6 digits")
    .regex(/^\d+$/, "TOTP code must contain only digits"),
});

export type MfaRegenerateDto = z.infer<typeof MfaRegenerateSchema>;
