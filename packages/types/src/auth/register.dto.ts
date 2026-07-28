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
 */
const MIN_BIRTH_DATE = new Date("1900-01-01T00:00:00.000Z");
const TODAY = new Date();

function minAgeDate(years: number): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d;
}

export const RegisterSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address").max(255),
  password: StrongPasswordSchema,
  firstName: z.string().trim().min(1, "First name is required").pipe(NoMarkupStringSchema(100)).optional(),
  lastName: z.string().trim().min(1, "Last name is required").pipe(NoMarkupStringSchema(100)).optional(),
  phone: z.string().max(20).optional(),
  dateOfBirth: z
    .coerce
    .date()
    .min(MIN_BIRTH_DATE, "Date of birth is invalid")
    .max(minAgeDate(18), "You must be at least 18 years old to register")
    .max(TODAY, "Date of birth cannot be in the future")
    .optional(),
});

export type RegisterDto = z.infer<typeof RegisterSchema>;
