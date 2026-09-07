import { z } from "zod";
import { StrongPasswordSchema, NoMarkupStringSchema } from "./password.schema";

/**
 * Registration input schema (Zod).
 *
 * Security features:
 *   - `email` is RFC email-validated, server-side only. We do NOT pattern-match
 *     on disposable/free providers — that's an abuse-control concern handled
 *     downstream (rate-limiter, later anti-abuse layer).
 *   - `password` is `StrongPasswordSchema` (8-128 chars, upper/lower/digit/special).
 *   - `firstName` / `lastName` — markup-banned regex prevents reflected HTML
 *     injection when interpolated into verification emails (audit B18).
 *   - `dateOfBirth` is coerced via `z.coerce.date()`, bounded [`1900-01-01`,
 *     today], and additionally min-age-checked (18 years) at the schema level
 *     so a prescribing platform can never register a minor (audit B29).
 *   - `phone` is validated with a basic E.164/UK-friendly regex (audit F4/F12).
 *
 * NOTE (audit fix F4): All identity fields are REQUIRED for a prescribing
 * platform. Profile completeness is enforced at registration, not deferred.
 *
 * NOTE (audit fix F6): Date bounds are checked at runtime via `.refine()`,
 * not at module-load time. The previous `const TODAY = new Date()` and
 * `minAgeDate(18)` were computed once at import and became stale in
 * long-running servers.
 */
const MIN_BIRTH_DATE = new Date("1900-01-01T00:00:00.000Z");

export const RegisterSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Invalid email address").max(255),
    password: StrongPasswordSchema,
    firstName: z.string().trim().min(1, "First name is required").pipe(NoMarkupStringSchema(100)),
    lastName: z.string().trim().min(1, "Last name is required").pipe(NoMarkupStringSchema(100)),
    phone: z
      .string()
      .max(20, "Phone number is too long")
      .regex(/^\+?[\d\s\-()]{7,20}$/, "Invalid phone number format"),
    dateOfBirth: z
      .coerce
      .date()
      .min(MIN_BIRTH_DATE, "Date of birth is invalid"),
    termsAccepted: z.boolean({ required_error: "You must accept the Terms and Conditions" }).refine((val) => val === true, {
      message: "You must accept the Terms and Conditions",
    }),
    dataProcessingConsent: z.boolean({ required_error: "You must consent to health data processing" }).refine((val) => val === true, {
      message: "You must consent to health data processing",
    }),
    gpNotificationConsent: z.boolean().optional().default(false),
  })
  .refine(
    (data) => {
      const now = new Date();
      return data.dateOfBirth <= now;
    },
    { message: "Date of birth cannot be in the future", path: ["dateOfBirth"] },
  )
  .refine(
    (data) => {
      const minAge = new Date();
      minAge.setFullYear(minAge.getFullYear() - 18);
      return data.dateOfBirth <= minAge;
    },
    { message: "You must be at least 18 years old to register", path: ["dateOfBirth"] },
  );

export type RegisterDto = z.infer<typeof RegisterSchema>;
