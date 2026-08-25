import { BadRequestException } from "@nestjs/common";
import { db } from "@excelrx/database";
import { PaymentsService } from "./payments.service";
import { consultations, prescriptions, treatmentProducts } from "@excelrx/database";

jest.mock("@excelrx/database", () => {
  const makeTable = (name: string) =>
    new Proxy(
      { _name: name },
      {
        get(target, prop: string | symbol) {
          if (prop in target) return target[prop as keyof typeof target];
          return `${name}.${String(prop)}`;
        },
      },
    );

  return {
    db: {
      select: jest.fn(),
    },
    orders: makeTable("orders"),
    orderItems: makeTable("orderItems"),
    orderStatusHistory: makeTable("orderStatusHistory"),
    payments: makeTable("payments"),
    refunds: makeTable("refunds"),
    processedWebhooks: makeTable("processedWebhooks"),
    products: makeTable("products"),
    productVariants: makeTable("productVariants"),
    consultations: makeTable("consultations"),
    prescriptions: makeTable("prescriptions"),
    treatmentProducts: makeTable("treatmentProducts"),
    invoices: makeTable("invoices"),
    inventory: makeTable("inventory"),
    users: makeTable("users"),
    settings: makeTable("settings"),
  };
});

jest.mock("drizzle-orm", () => ({
  eq: jest.fn((left: unknown, right: unknown) => ({ op: "eq", left, right })),
  and: jest.fn((...conditions: unknown[]) => ({ op: "and", conditions })),
  or: jest.fn((...conditions: unknown[]) => ({ op: "or", conditions })),
  gte: jest.fn((left: unknown, right: unknown) => ({ op: "gte", left, right })),
  gt: jest.fn((left: unknown, right: unknown) => ({ op: "gt", left, right })),
  inArray: jest.fn((left: unknown, values: unknown[]) => ({ op: "inArray", left, values })),
  isNull: jest.fn((value: unknown) => ({ op: "isNull", value })),
  sql: jest.fn(() => ({ op: "sql" })),
  desc: jest.fn((value: unknown) => ({ op: "desc", value })),
}));

jest.mock("stripe", () => jest.fn().mockImplementation(() => ({})));

function createSelectChain(result: unknown[]) {
  return {
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue(result),
  };
}

describe("PaymentsService VAT settings", () => {
  beforeEach(() => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    jest.clearAllMocks();
  });

  it("reads VAT rates from settings and parses raw or JSON-encoded values", async () => {
    const from = jest.fn().mockResolvedValue([
      { key: "vat_rate_otc", value: '"17.50"' },
      { key: "vat_rate_prescription", value: "0" },
    ]);
    (db.select as jest.Mock).mockReturnValue({ from });

    const rates = await (new PaymentsService({} as any, {} as any) as any).getVatRates();

    expect(rates).toEqual({ otc: 17.5, prescription: 0 });
  });

  it("falls back to safe VAT defaults when settings are missing or invalid", async () => {
    const from = jest.fn().mockResolvedValue([{ key: "vat_rate_otc", value: "not-a-number" }]);
    (db.select as jest.Mock).mockReturnValue({ from });

    const rates = await (new PaymentsService({} as any, {} as any) as any).getVatRates();

    expect(rates).toEqual({ otc: 20, prescription: 0 });
  });
});

describe("PaymentsService POM gate (INV-03)", () => {
  const selectResponses: Record<string, any[]> = {};

  beforeEach(() => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    jest.clearAllMocks();
    selectResponses.consultations = [];
    selectResponses.prescriptions = [];
    selectResponses.treatmentProducts = [];
    const chain = {
      from: jest.fn((t: any) => {
        chain._from = t;
        chain._table = (t.id as string).split(".")[0];
        return chain;
      }),
      where: jest.fn(() => chain),
      innerJoin: jest.fn(() => chain),
      leftJoin: jest.fn(() => chain),
      limit: jest.fn(() => {
        const table = chain._table || "";
        return Promise.resolve(selectResponses[table] || []);
      }),
      then: (resolve: any) => resolve(selectResponses[chain._table || ""] || []),
    };
    (db.select as jest.Mock).mockReturnValue(chain);
  });

  async function callGate(opts: {
    consultation?: any;
    hasPrescription?: boolean;
    allowedProductIds?: string[];
  }) {
    if (opts.consultation) selectResponses.consultations = [opts.consultation];
    if (opts.hasPrescription !== undefined)
      selectResponses.prescriptions = opts.hasPrescription ? [{ id: "rx-1" }] : [];
    if (opts.allowedProductIds)
      selectResponses.treatmentProducts = opts.allowedProductIds.map((pid) => ({ productId: pid }));
    const svc = new PaymentsService({} as any, {} as any) as any;
    return svc.assertConsultationAuthorizesPrescription("cons-1", "user-1", [{ productId: "prod-pom" }]);
  }

  it("throws when consultation does not exist", async () => {
    await expect(callGate({ consultation: undefined })).rejects.toThrow(
      new BadRequestException("Consultation not found"),
    );
  });

  it("throws when consultation belongs to another user", async () => {
    await expect(
      callGate({ consultation: { patientId: "other-user", treatmentId: "t-1", status: "approved" } }),
    ).rejects.toThrow(/does not belong to the current user/);
  });

  it("throws when consultation is not approved", async () => {
    await expect(
      callGate({ consultation: { patientId: "user-1", treatmentId: "t-1", status: "reviewing" } }),
    ).rejects.toThrow(/not approved/);
  });

  it("throws when no prescription was issued", async () => {
    await expect(
      callGate({
        consultation: { patientId: "user-1", treatmentId: "t-1", status: "approved" },
        hasPrescription: false,
      }),
    ).rejects.toThrow(/No prescription has been issued/);
  });

  it("throws when the prescription does not cover the product", async () => {
    await expect(
      callGate({
        consultation: { patientId: "user-1", treatmentId: "t-1", status: "approved" },
        hasPrescription: true,
        allowedProductIds: ["some-other-product"],
      }),
    ).rejects.toThrow(/does not cover/);
  });

  it("passes for an approved consultation whose prescription covers the product", async () => {
    await expect(
      callGate({
        consultation: { patientId: "user-1", treatmentId: "t-1", status: "approved" },
        hasPrescription: true,
        allowedProductIds: ["prod-pom"],
      }),
    ).resolves.toBeUndefined();
  });
});
