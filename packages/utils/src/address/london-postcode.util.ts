/**
 * UK & London Postcode and Address Validation Utilities
 *
 * Validates UK postcode formatting and checks whether the address
 * falls within ExcelRx's London and Greater London clinical delivery zone.
 */

// Official Inner and Outer London postal district prefixes
const LONDON_POSTCODE_PREFIXES = [
  // Central & Inner London
  "EC1", "EC2", "EC3", "EC4",
  "WC1", "WC2",
  "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "E10", "E11", "E12", "E13", "E14", "E15", "E16", "E17", "E18", "E20", "E1W",
  "N1", "N2", "N3", "N4", "N5", "N6", "N7", "N8", "N9", "N10", "N11", "N12", "N13", "N14", "N15", "N16", "N17", "N18", "N19", "N20", "N21", "N22", "N1C",
  "NW1", "NW2", "NW3", "NW4", "NW5", "NW6", "NW7", "NW8", "NW9", "NW10", "NW11",
  "SE1", "SE2", "SE3", "SE4", "SE5", "SE6", "SE7", "SE8", "SE9", "SE10", "SE11", "SE12", "SE13", "SE14", "SE15", "SE16", "SE17", "SE18", "SE19", "SE20", "SE21", "SE22", "SE23", "SE24", "SE25", "SE26", "SE27", "SE28",
  "SW1", "SW2", "SW3", "SW4", "SW5", "SW6", "SW7", "SW8", "SW9", "SW10", "SW11", "SW12", "SW13", "SW14", "SW15", "SW16", "SW17", "SW18", "SW19", "SW20",
  "SW1A", "SW1E", "SW1H", "SW1P", "SW1V", "SW1W", "SW1X", "SW1Y",
  "W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11", "W12", "W13", "W14",
  "W1A", "W1B", "W1C", "W1D", "W1F", "W1G", "W1H", "W1J", "W1K", "W1S", "W1T", "W1U", "W1W",
  // Greater London Boroughs / Outer Postal Areas
  "BR1", "BR2", "BR3", "BR4", "BR5", "BR6", "BR7", "BR8", // Bromley
  "CR0", "CR2", "CR4", "CR5", "CR7", "CR8", "CR9", // Croydon
  "DA1", "DA5", "DA6", "DA7", "DA8", "DA14", "DA15", "DA16", "DA17", "DA18", // Bexley / Dartford
  "EN1", "EN2", "EN3", "EN4", "EN5", // Enfield
  "HA0", "HA1", "HA2", "HA3", "HA4", "HA5", "HA6", "HA7", "HA8", "HA9", // Harrow / Brent
  "IG1", "IG2", "IG3", "IG4", "IG5", "IG6", "IG7", "IG8", "IG11", // Ilford / Redbridge
  "KT1", "KT2", "KT3", "KT4", "KT5", "KT6", "KT9", // Kingston
  "RM1", "RM2", "RM3", "RM5", "RM6", "RM7", "RM8", "RM9", "RM10", "RM11", "RM12", "RM13", "RM14", // Havering / Barking
  "SM1", "SM2", "SM3", "SM4", "SM5", "SM6", "SM7", // Sutton
  "TW1", "TW2", "TW3", "TW4", "TW5", "TW7", "TW8", "TW9", "TW10", "TW11", "TW12", "TW13", "TW14", // Richmond / Hounslow
  "UB1", "UB2", "UB3", "UB4", "UB5", "UB6", "UB7", "UB8", "UB9", "UB10", // Hillingdon / Ealing
  "WD3", "WD6", "WD19", "WD23", // Outer London borders
];

const UK_POSTCODE_REGEX = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

export interface PostcodeValidationResult {
  valid: boolean;
  isLondon: boolean;
  formatted?: string;
  outwardCode?: string;
  areaDescription?: string;
  error?: string;
}

/**
 * Validates a UK postcode and checks if it falls inside London & Greater London.
 */
export function validateLondonPostcode(rawPostcode: string | null | undefined): PostcodeValidationResult {
  if (!rawPostcode || typeof rawPostcode !== "string" || !rawPostcode.trim()) {
    return {
      valid: false,
      isLondon: false,
      error: "Postcode is required.",
    };
  }

  const clean = rawPostcode.trim().toUpperCase().replace(/\s+/g, "");

  // Format with standard space between outward and inward codes (e.g. SW1A 1AA)
  let formatted = clean;
  if (clean.length > 3) {
    const inward = clean.slice(-3);
    const outward = clean.slice(0, -3);
    formatted = `${outward} ${inward}`;
  }

  if (!UK_POSTCODE_REGEX.test(formatted)) {
    return {
      valid: false,
      isLondon: false,
      error: "Please enter a valid UK postcode (e.g. SW1A 1AA).",
    };
  }

  const outward = (formatted.split(" ")[0] ?? "").toUpperCase();

  // Check prefix matching (exact outward or starting outward match)
  const isLondon = LONDON_POSTCODE_PREFIXES.some(
    (prefix) => outward === prefix || outward.startsWith(prefix)
  );

  if (!isLondon) {
    return {
      valid: true,
      isLondon: false,
      formatted,
      outwardCode: outward,
      error: `ExcelRx delivery is currently restricted to London addresses. "${formatted}" is outside our London clinical delivery zone.`,
    };
  }

  return {
    valid: true,
    isLondon: true,
    formatted,
    outwardCode: outward,
    areaDescription: "London & Greater London Delivery Zone",
  };
}

/**
 * Asynchronously lookup a postcode using the UK postcodes service for auto-continuation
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
  const localCheck = validateLondonPostcode(rawPostcode);
  if (!localCheck.valid) {
    return { success: false, error: localCheck.error };
  }
  if (!localCheck.isLondon) {
    return { success: false, error: localCheck.error, isLondon: false };
  }

  try {
    const clean = rawPostcode.trim().replace(/\s+/g, "");
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(clean)}`);
    if (!res.ok) {
      // Fall back to local validation
      return {
        success: true,
        postcode: localCheck.formatted,
        city: "London",
        district: localCheck.outwardCode,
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
    const result = data.result;
    return {
      success: true,
      postcode: result?.postcode || localCheck.formatted,
      city: result?.admin_district || "London",
      district: result?.parliamentary_constituency || result?.admin_district || "London",
      county: result?.admin_county || "Greater London",
      isLondon: true,
    };
  } catch {
    // Offline / fallback response
    return {
      success: true,
      postcode: localCheck.formatted,
      city: "London",
      district: localCheck.outwardCode,
      isLondon: true,
    };
  }
}
