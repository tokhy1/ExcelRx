import { BadRequestException } from "@nestjs/common";
import { db } from "@excelrx/database";
import { PaymentsService } from "./payments.service";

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
    coupons: makeTable("coupons"),
    couponUsage: makeTable("couponUsage"),
    consultations: makeTable("consultations"),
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

function createUpdateChain(result: unknown[]) {
  return {
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue(result),
  };
}

function createInsertChain(result: unknown[] = [{ id: "usage-1" }]) {
  return {
    values: jest.fn().mockReturnThis(),
    onConflictDoNothing: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue(result),
  };
}

describe("PaymentsService coupon reservations", () => {
  beforeEach(() => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    jest.clearAllMocks();
  });

  it("atomically increments available coupon usage before inserting the usage reservation", async () => {
    const tx = {
      select: jest.fn(() => createSelectChain([])),
      update: jest.fn(() => createUpdateChain([{ id: "coupon-1" }])),
      insert: jest.fn(() => createInsertChain()),
    };

    await (new PaymentsService({} as any, {} as any) as any).reserveCouponUsage(
      tx,
      { id: "coupon-1" },
      "user-1",
      "order-1",
    );

    expect(tx.update).toHaveBeenCalled();
    expect(tx.insert).toHaveBeenCalled();
  });

  it("rejects the reservation when the atomic coupon update finds no available usage", async () => {
    const tx = {
      select: jest.fn(() => createSelectChain([])),
      update: jest.fn(() => createUpdateChain([])),
      insert: jest.fn(() => createInsertChain()),
    };

    await expect(
      (new PaymentsService({} as any, {} as any) as any).reserveCouponUsage(
        tx,
        { id: "coupon-1" },
        "user-1",
        "order-1",
      ),
    ).rejects.toThrow(BadRequestException);
    expect(tx.insert).not.toHaveBeenCalled();
  });
});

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
