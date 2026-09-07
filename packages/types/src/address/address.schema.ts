/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

import { z } from "zod";

/**
 * Standard UK Postcode regex:
 * Outward code: 1-2 letters, 1-2 digits (or digit + letter for London districts like SW1A, W1A, EC1A).
 * Inward code: 1 digit + 2 letters (typically omitting letters C, I, K, M, O, V).
 */
export const UK_POSTCODE_REGEX = /^[A-Z]{1,2}[0-9][A-Z0-9]?\s*[0-9][A-Z]{2}$/i;

/**
 * Normalizes a raw UK postcode string:
 * - Trims whitespace
 * - Converts to uppercase
 * - Collapses internal whitespace to a single space between outward and inward codes (e.g. "sw1a1aa" -> "SW1A 1AA")
 */
export function normalizeUkPostcode(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (clean.length > 3) {
    const inward = clean.slice(-3);
    const outward = clean.slice(0, -3);
    return `${outward} ${inward}`;
  }
  return clean;
}

/**
 * Single UK Address Zod Schema
 * Shared across API, DTOs, payments, and frontend forms.
 */
export const UkAddressSchema = z.object({
  line1: z
    .string({ required_error: "Address line 1 is required" })
    .trim()
    .min(1, "Address line 1 is required")
    .max(100, "Address line 1 must be 100 characters or fewer"),
  line2: z
    .string()
    .trim()
    .max(100, "Address line 2 must be 100 characters or fewer")
    .optional()
    .or(z.literal(""))
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),
  city: z
    .string({ required_error: "City is required" })
    .trim()
    .min(1, "City is required")
    .max(100, "City must be 100 characters or fewer"),
  county: z
    .string()
    .trim()
    .max(100, "County must be 100 characters or fewer")
    .optional()
    .or(z.literal(""))
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),
  postcode: z
    .string({ required_error: "Postcode is required" })
    .trim()
    .transform((val) => normalizeUkPostcode(val))
    .refine((val) => UK_POSTCODE_REGEX.test(val), {
      message: "Please enter a valid UK postcode (e.g. SW1A 1AA)",
    }),
  country: z.literal("GB", {
    errorMap: () => ({ message: "Delivery is currently restricted to the United Kingdom (GB)" }),
  }),
});

export type UkAddress = z.infer<typeof UkAddressSchema>;
export type UkAddressInput = z.input<typeof UkAddressSchema>;
