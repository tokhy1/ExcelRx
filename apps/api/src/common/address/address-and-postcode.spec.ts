import {
  validateUkPostcode,
  isLondonPostcode,
  normalizeUkPostcode,
  validateLondonPostcode,
} from "@excelrx/utils";
import { UkAddressSchema } from "@excelrx/types";

describe("UK Postcode and Address Validation", () => {
  describe("normalizeUkPostcode", () => {
    it("normalizes and inserts the standard single space before the 3-character inward code", () => {
      expect(normalizeUkPostcode("sw1a1aa")).toBe("SW1A 1AA");
      expect(normalizeUkPostcode("  ec1a  1bb  ")).toBe("EC1A 1BB");
      expect(normalizeUkPostcode("w1a0ax")).toBe("W1A 0AX");
      expect(normalizeUkPostcode("m11aa")).toBe("M1 1AA");
      expect(normalizeUkPostcode("b338th")).toBe("B33 8TH");
      expect(normalizeUkPostcode("cr26xh")).toBe("CR2 6XH");
      expect(normalizeUkPostcode("dn551pt")).toBe("DN55 1PT");
      expect(normalizeUkPostcode("se17pb")).toBe("SE1 7PB");
    });
  });

  describe("validateUkPostcode", () => {
    it("returns valid: true and formatted string for valid UK postcodes", () => {
      const validCodes = [
        "SW1A 1AA",
        "EC1A 1BB",
        "W1A 0AX",
        "M1 1AA",
        "B33 8TH",
        "CR2 6XH",
        "DN55 1PT",
        "SE1 7PB",
      ];

      for (const code of validCodes) {
        const result = validateUkPostcode(code);
        expect(result.valid).toBe(true);
        expect(result.formatted).toBe(code);
      }
    });

    it("returns valid: false for invalid postcodes", () => {
      const invalidCodes = [
        "",
        "   ",
        "12345",
        "INVALID",
        "SW1A 1A",
        "ABC DEF",
        "90210",
      ];

      for (const code of invalidCodes) {
        const result = validateUkPostcode(code);
        expect(result.valid).toBe(false);
        expect(result.error).toBeDefined();
      }
    });
  });

  describe("isLondonPostcode", () => {
    it("correctly identifies London postcodes", () => {
      const londonCodes = [
        "SW1A 1AA", // Central
        "EC1A 1BB", // City
        "W1A 0AX",  // West End
        "SE1 7PB",  // South East
        "N1 9GU",   // North
        "NW1 4NP",  // North West
        "E1 6AN",   // East
        "WC2N 5DU", // West Central
        "CR0 1AA",  // Croydon
        "BR1 1AA",  // Bromley
        "EN1 1AA",  // Enfield
        "HA0 1AA",  // Harrow
        "IG1 1AA",  // Ilford
        "KT1 1AA",  // Kingston
        "RM1 1AA",  // Romford
        "SM1 1AA",  // Sutton
        "TW1 1AA",  // Twickenham
        "TW6 1AA",  // Heathrow
        "UB1 1AA",  // Southall
        "DA14 1AA", // Sidcup
      ];

      for (const code of londonCodes) {
        expect(isLondonPostcode(code)).toBe(true);
      }
    });

    it("rejects non-London UK postcodes", () => {
      const nonLondonCodes = [
        "M1 1AA",   // Manchester
        "B33 8TH",  // Birmingham
        "EH1 1YZ",  // Edinburgh
        "CF10 1AA", // Cardiff
        "BT1 5GS",  // Belfast
        "BS1 4DJ",  // Bristol
        "LS1 1UR",  // Leeds
        "CB2 1TN",  // Cambridge
        "OX1 2JD",  // Oxford
      ];

      for (const code of nonLondonCodes) {
        expect(isLondonPostcode(code)).toBe(false);
      }
    });

    it("prevents phantom prefix matching on outward codes", () => {
      // E7 is London, but non-existent outward like E77 should not match via startsWith
      expect(isLondonPostcode("E77 1AA")).toBe(false);
      expect(isLondonPostcode("SE99 1AA")).toBe(false);
    });
  });

  describe("validateLondonPostcode (legacy alias)", () => {
    it("validates and identifies london vs non-london correctly", () => {
      expect(validateLondonPostcode("SW1A 1AA")).toMatchObject({
        valid: true,
        isLondon: true,
        formatted: "SW1A 1AA",
      });

      expect(validateLondonPostcode("M1 1AA")).toMatchObject({
        valid: true,
        isLondon: false,
        formatted: "M1 1AA",
      });

      expect(validateLondonPostcode("INVALID")).toMatchObject({
        valid: false,
        isLondon: false,
      });
    });
  });

  describe("UkAddressSchema", () => {
    it("successfully parses valid UK address with GB country code and normalizes postcode", () => {
      const input = {
        line1: "10 Downing Street",
        line2: "Westminster",
        city: "London",
        county: "Greater London",
        postcode: "sw1a 2aa",
        country: "GB" as const,
      };

      const parsed = UkAddressSchema.parse(input);
      expect(parsed.postcode).toBe("SW1A 2AA");
      expect(parsed.country).toBe("GB");
      expect(parsed.line1).toBe("10 Downing Street");
      expect(parsed.line2).toBe("Westminster");
    });

    it("rejects invalid country codes (e.g. non-GB)", () => {
      const input = {
        line1: "10 Downing Street",
        city: "London",
        postcode: "SW1A 2AA",
        country: "UK", // must be 'GB'
      };

      const result = UkAddressSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("rejects invalid postcode format", () => {
      const input = {
        line1: "10 Downing Street",
        city: "London",
        postcode: "12345",
        country: "GB",
      };

      const result = UkAddressSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });
});
