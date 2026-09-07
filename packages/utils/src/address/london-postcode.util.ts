/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

/**
 * UK & London Postcode and Address Validation Utilities
 *
 * Split into two concern-separated exports:
 *   - `validateUkPostcode` — validates and normalises any UK postcode
 *   - `isLondonPostcode`  — checks whether a (valid) postcode is in the London delivery zone
 *
 * Key fixes vs. the previous monolithic version:
 *   1. Prefix matching is now ANCHORED: outward code must EQUAL a known prefix
 *      (no more "E77" matching "E7" or "N1P" matching "N1").
 *   2. Added TW6 (Heathrow Airport postal district).
 *   3. `lookupLondonPostcode` now times out after 5 s and handles 404 honestly.
 *
 * @legacy  `validateLondonPostcode` is kept as a re-export alias so existing
 *          callers are not broken during migration.
 */

// ─── London postal-district prefix list ──────────────────────────────────────

/**
 * All valid outward codes that are within the ExcelRx London / Greater London
 * clinical delivery zone.
 *
 * IMPORTANT: Matching is done with === (exact equality on the outward code), NOT
 * startsWith, so there are no phantom accepts like E77 → E7 or N1P → N1.
 * Each prefix here is a complete outward code (e.g. "SW1A", "E14").
 */
const LONDON_OUTWARD_CODES = new Set<string>([
  // Central & Inner London
  "EC1A", "EC1M", "EC1N", "EC1P", "EC1R", "EC1V", "EC1Y",
  "EC2A", "EC2M", "EC2N", "EC2P", "EC2R", "EC2V", "EC2Y",
  "EC3A", "EC3M", "EC3N", "EC3P", "EC3R", "EC3V",
  "EC4A", "EC4M", "EC4N", "EC4P", "EC4R", "EC4V", "EC4Y",
  "WC1A", "WC1B", "WC1E", "WC1H", "WC1N", "WC1R", "WC1V", "WC1X",
  "WC2A", "WC2B", "WC2E", "WC2H", "WC2N", "WC2R",
  // E – East London
  "E1", "E1W", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9",
  "E10", "E11", "E12", "E13", "E14", "E15", "E16", "E17", "E18", "E20",
  // N – North London
  "N1", "N1C", "N2", "N3", "N4", "N5", "N6", "N7", "N8", "N9",
  "N10", "N11", "N12", "N13", "N14", "N15", "N16", "N17", "N18", "N19", "N20", "N21", "N22",
  // NW – North West London
  "NW1", "NW1W", "NW2", "NW3", "NW4", "NW5", "NW6", "NW7", "NW8", "NW9", "NW10", "NW11",
  // SE – South East London
  "SE1", "SE1P", "SE2", "SE3", "SE4", "SE5", "SE6", "SE7", "SE8", "SE9",
  "SE10", "SE11", "SE12", "SE13", "SE14", "SE15", "SE16", "SE17", "SE18",
  "SE19", "SE20", "SE21", "SE22", "SE23", "SE24", "SE25", "SE26", "SE27", "SE28",
  // SW – South West London
  "SW1A", "SW1E", "SW1H", "SW1P", "SW1V", "SW1W", "SW1X", "SW1Y",
  "SW2", "SW3", "SW4", "SW5", "SW6", "SW7", "SW8", "SW9",
  "SW10", "SW11", "SW12", "SW13", "SW14", "SW15", "SW16", "SW17", "SW18", "SW19", "SW20",
  // W – West London
  "W1A", "W1B", "W1C", "W1D", "W1F", "W1G", "W1H", "W1J", "W1K", "W1S", "W1T", "W1U", "W1W",
  "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11", "W12", "W13", "W14",
  // Greater London Boroughs / Outer Postal Areas
  "BR1", "BR2", "BR3", "BR4", "BR5", "BR6", "BR7", "BR8",           // Bromley
  "CR0", "CR2", "CR4", "CR5", "CR7", "CR8", "CR9",                   // Croydon
  "DA1", "DA5", "DA6", "DA7", "DA8", "DA14", "DA15", "DA16", "DA17", "DA18", // Bexley/Dartford
  "EN1", "EN2", "EN3", "EN4", "EN5",                                 // Enfield
  "HA0", "HA1", "HA2", "HA3", "HA4", "HA5", "HA6", "HA7", "HA8", "HA9", // Harrow/Brent
  "IG1", "IG2", "IG3", "IG4", "IG5", "IG6", "IG7", "IG8", "IG11",   // Ilford/Redbridge
  "KT1", "KT2", "KT3", "KT4", "KT5", "KT6", "KT9",                  // Kingston
  "RM1", "RM2", "RM3", "RM5", "RM6", "RM7", "RM8", "RM9", "RM10", "RM11", "RM12", "RM13", "RM14", // Havering/Barking
  "SM1", "SM2", "SM3", "SM4", "SM5", "SM6", "SM7",                   // Sutton
  "TW1", "TW2", "TW3", "TW4", "TW5", "TW6", "TW7", "TW8", "TW9", "TW10", "TW11", "TW12", "TW13", "TW14", // Richmond/Hounslow + TW6 Heathrow
  "UB1", "UB2", "UB3", "UB4", "UB5", "UB6", "UB7", "UB8", "UB9", "UB10", // Hillingdon/Ealing
  "WD3", "WD6", "WD19", "WD23",                                      // Outer London borders
]);

// ─── UK postcode regex (strict) ──────────────────────────────────────────────

/**
 * Matches a postcode AFTER normalisation (uppercase, single space).
 * Pattern: AN NAA | ANN NAA | AAN NAA | AANN NAA | ANA NAA | AANA NAA
 */
const UK_POSTCODE_REGEX = /^([A-Z]{1,2}[0-9][A-Z0-9]?) ([0-9][A-Z]{2})$/;

// ─── Normalisation ────────────────────────────────────────────────────────────

/**
 * Normalises a raw postcode to standard UK format:
 *   "sw1a1aa"  → "SW1A 1AA"
 *   " M1  1AE" → "M1 1AE"
 */
export function normalizeUkPostcode(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (clean.length > 3) {
    return `${clean.slice(0, -3)} ${clean.slice(-3)}`;
  }
  return clean;
}

// ─── Core validation ──────────────────────────────────────────────────────────

export interface PostcodeValidationResult {
  valid: boolean;
  isLondon: boolean;
  formatted?: string;
  outwardCode?: string;
  areaDescription?: string;
  error?: string;
}

/**
 * Validates and normalises a UK postcode.
 *
 * Returns `{ valid: true, formatted, outwardCode }` on success (regardless of
 * whether the postcode is in London — use `isLondonPostcode` for that).
 * Returns `{ valid: false, error }` on failure.
 */
export function validateUkPostcode(raw: string | null | undefined): PostcodeValidationResult {
  if (!raw || typeof raw !== "string" || !raw.trim()) {
    return { valid: false, isLondon: false, error: "Postcode is required." };
  }

  const formatted = normalizeUkPostcode(raw);

  if (!UK_POSTCODE_REGEX.test(formatted)) {
    return {
      valid: false,
      isLondon: false,
      error: "Please enter a valid UK postcode (e.g. SW1A 1AA).",
    };
  }

  const outwardCode = formatted.split(" ")[0]!;
  const londonFlag = isLondonPostcode(formatted);

  return {
    valid: true,
    isLondon: londonFlag,
    formatted,
    outwardCode,
    areaDescription: londonFlag ? "London & Greater London Delivery Zone" : undefined,
  };
}

/**
 * Checks whether a (valid, normalised) postcode falls within the London
 * delivery zone.
 *
 * The check uses EXACT outward-code equality against a known-good set, so
 * there are no phantom matches (e.g. "E77" cannot slip through as "E7").
 */
export function isLondonPostcode(normalizedPostcode: string): boolean {
  const outward = normalizedPostcode.split(" ")[0] ?? "";
  return LONDON_OUTWARD_CODES.has(outward.toUpperCase());
}

// ─── Legacy alias (backward-compat) ──────────────────────────────────────────

/**
 * @deprecated Use `validateUkPostcode` + `isLondonPostcode` instead.
 * Kept to avoid breaking existing callers during migration.
 */
export function validateLondonPostcode(raw: string | null | undefined): PostcodeValidationResult {
  const result = validateUkPostcode(raw);
  if (!result.valid) return result;
  if (!result.isLondon) {
    return {
      ...result,
      error: `ExcelRx delivery is currently restricted to London addresses. "${result.formatted}" is outside our London clinical delivery zone.`,
    };
  }
  return result;
}

// ─── Async postcodes.io lookup ────────────────────────────────────────────────

const POSTCODES_IO_TIMEOUT_MS = 5_000;

/**
 * Lookup a postcode via postcodes.io for address auto-fill.
 *
 * - Times out after 5 s (no hanging requests on slow connections).
 * - 404 (terminated / non-existent postcode) is treated honestly: returns
 *   `{ success: false }` rather than silently falling back to "London".
 * - Any network error falls back to the local validation result.
 */
export async function lookupLondonPostcode(rawPostcode: string): Promise<{
  success: boolean;
  postcode?: string;
  city?: string;
  district?: string;
  county?: string;
  isLondon?: boolean;
  error?: string;
}> {
  const local = validateUkPostcode(rawPostcode);
  if (!local.valid) {
    return { success: false, error: local.error };
  }
  if (!local.isLondon) {
    return {
      success: false,
      isLondon: false,
      error: `ExcelRx delivery is currently restricted to London addresses. "${local.formatted}" is outside our London clinical delivery zone.`,
    };
  }

  const clean = rawPostcode.trim().replace(/\s+/g, "");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), POSTCODES_IO_TIMEOUT_MS);

  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(clean)}`, {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.status === 404) {
      // Postcode terminated or does not exist — honest 404
      return {
        success: false,
        error: `Postcode "${local.formatted}" was not found. Please check and try again.`,
      };
    }

    if (!res.ok) {
      // Other HTTP error — fall back to local validation
      return {
        success: true,
        postcode: local.formatted,
        city: "London",
        district: local.outwardCode,
        isLondon: true,
      };
    }

    const data = (await res.json()) as {
      result?: {
        postcode?: string;
        admin_district?: string;
        parliamentary_constituency?: string;
        admin_county?: string;
      };
    };
    const r = data.result;
    return {
      success: true,
      postcode: r?.postcode ?? local.formatted,
      city: r?.admin_district ?? "London",
      district: r?.parliamentary_constituency ?? r?.admin_district ?? "London",
      county: r?.admin_county ?? "Greater London",
      isLondon: true,
    };
  } catch {
    clearTimeout(timeoutId);
    // Offline / network error / AbortError — fall back to local
    return {
      success: true,
      postcode: local.formatted,
      city: "London",
      district: local.outwardCode,
      isLondon: true,
    };
  }
}
