import { BadRequestException } from "@nestjs/common";
import { CatalogService } from "./catalog.service";

const mockDb = {
  select: jest.fn(),
  insert: jest.fn(),
};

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
    get db() {
      return mockDb;
    },
    categories: makeTable("categories"),
    products: makeTable("products"),
    productVariants: makeTable("productVariants"),
    productImages: makeTable("productImages"),
    treatments: makeTable("treatments"),
    treatmentProducts: makeTable("treatmentProducts"),
    inventory: makeTable("inventory"),
    users: makeTable("users"),
  };
});

jest.mock("drizzle-orm", () => ({
  eq: jest.fn((left: unknown, right: unknown) => ({ op: "eq", left, right })),
  and: jest.fn((...conditions: unknown[]) => ({ op: "and", conditions })),
  like: jest.fn((left: unknown, right: unknown) => ({ op: "like", left, right })),
  ilike: jest.fn((left: unknown, right: unknown) => ({ op: "ilike", left, right })),
  sql: jest.fn(() => ({ op: "sql", mapWith: jest.fn().mockReturnThis() })),
  desc: jest.fn((value: unknown) => ({ op: "desc", value })),
  asc: jest.fn((value: unknown) => ({ op: "asc", value })),
  count: jest.fn(() => ({ op: "count" })),
  inArray: jest.fn((left: unknown, values: unknown[]) => ({ op: "inArray", left, values })),
  or: jest.fn((...conditions: unknown[]) => ({ op: "or", conditions })),
}));

function createSelectChain(result: unknown[]) {
  return {
    from: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockResolvedValue(result),
    limit: jest.fn().mockResolvedValue(result),
  };
}

function createInsertChain(result: unknown[]) {
  return {
    values: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue(result),
  };
}

describe("CatalogService", () => {
  it("is defined", () => {
    expect(CatalogService).toBeDefined();
  });
});
