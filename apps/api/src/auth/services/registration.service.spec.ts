import { BadRequestException } from "@nestjs/common";
import { RegistrationService } from "./registration.service";
import { RegisterSchema } from "@excelrx/types";

// Argon2 mock
jest.mock("argon2", () => ({
  hash: jest.fn(async (v: string) => `hash:${v}`),
}));

// Password pwned mock
jest.mock("@excelrx/utils", () => {
  const actual = jest.requireActual("@excelrx/utils");
  return {
    ...actual,
    isPasswordPwned: jest.fn(async () => 0),
    generateOpaqueToken: jest.fn(async () => ({
      raw: "raw-token-123",
      lookupHash: "lookup-hash-123",
      argonHash: "argon-hash-123",
    })),
  };
});

// Database mock
const insertedValues: { table: any; data: any }[] = [];
let selectResultsQueue: any[][] = [];

jest.mock("@excelrx/database", () => {
  const actual = jest.requireActual("@excelrx/database");
  return {
    ...actual,
    db: {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => ({
            limit: jest.fn(async () => {
              if (selectResultsQueue.length > 0) {
                return selectResultsQueue.shift();
              }
              return [];
            }),
          })),
        })),
      })),
      insert: jest.fn((table) => ({
        values: jest.fn((val) => {
          insertedValues.push({ table, data: val });
          return {
            returning: jest.fn(async () => [{ id: "new-user-1", email: "patient@example.com", firstName: "Alice" }]),
          };
        }),
      })),
    },
  };
});

describe("Registration & Consent Persistence", () => {
  let service: RegistrationService;
  let mockEmailService: any;
  let mockAuditService: any;

  beforeEach(() => {
    insertedValues.length = 0;
    selectResultsQueue = [];

    mockEmailService = {
      sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
      sendDuplicateRegistrationEmail: jest.fn().mockResolvedValue(undefined),
    };
    mockAuditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    service = new RegistrationService(mockEmailService, mockAuditService);
  });

  describe("RegisterSchema validation", () => {
    const validData = {
      email: "test@example.com",
      password: "Password123!",
      firstName: "Jane",
      lastName: "Doe",
      phone: "+447123456789",
      dateOfBirth: "1990-01-01",
      termsAccepted: true,
      dataProcessingConsent: true,
      gpNotificationConsent: true,
    };

    it("accepts valid registration payload with consents", () => {
      const parsed = RegisterSchema.parse(validData);
      expect(parsed.email).toBe("test@example.com");
      expect(parsed.termsAccepted).toBe(true);
      expect(parsed.dataProcessingConsent).toBe(true);
      expect(parsed.gpNotificationConsent).toBe(true);
    });

    it("rejects registration when termsAccepted is missing or false", () => {
      const result = RegisterSchema.safeParse({ ...validData, termsAccepted: false });
      expect(result.success).toBe(false);
    });

    it("rejects registration when dataProcessingConsent is missing or false", () => {
      const result = RegisterSchema.safeParse({ ...validData, dataProcessingConsent: false });
      expect(result.success).toBe(false);
    });

    it("defaults gpNotificationConsent to false when omitted", () => {
      const { gpNotificationConsent, ...rest } = validData;
      const parsed = RegisterSchema.parse(rest);
      expect(parsed.gpNotificationConsent).toBe(false);
    });
  });

  describe("RegistrationService.register", () => {
    it("creates user, assigns role, writes verification token and persists user_consents rows", async () => {
      // 1st query: check existing user (returns empty)
      // 2nd query: lookup default "User" role
      selectResultsQueue = [[], [{ id: "role-user-id" }]];

      const dto = {
        email: "patient@example.com",
        password: "Password123!",
        firstName: "Alice",
        lastName: "Smith",
        phone: "+447123456789",
        dateOfBirth: new Date("1995-05-15"),
        termsAccepted: true as const,
        dataProcessingConsent: true as const,
        gpNotificationConsent: true,
      };

      const result = await service.register(dto, "127.0.0.1", "jest-agent");

      expect(result.verificationTokenSent).toBe(true);
      expect(mockEmailService.sendVerificationEmail).toHaveBeenCalledWith(
        "patient@example.com",
        "raw-token-123",
        "Alice",
      );

      // Verify user_consents inserts
      const consentInsert = insertedValues.find((v) => Array.isArray(v.data) && v.data.length === 3);
      expect(consentInsert).toBeDefined();
      expect(consentInsert?.data).toEqual([
        {
          userId: "new-user-1",
          consentType: "terms_and_conditions",
          granted: true,
          version: "1.0",
        },
        {
          userId: "new-user-1",
          consentType: "data_processing",
          granted: true,
          version: "1.0",
        },
        {
          userId: "new-user-1",
          consentType: "gp_notification",
          granted: true,
          version: "1.0",
        },
      ]);

      // Verify audit log
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: "new-user-1",
          action: "user.registered",
          entityType: "user",
          newData: expect.objectContaining({
            email: "patient@example.com",
            consents: {
              termsAccepted: true,
              dataProcessingConsent: true,
              gpNotificationConsent: true,
            },
          }),
        }),
      );
    });
  });
});
