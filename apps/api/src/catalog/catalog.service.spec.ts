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
    reviews: makeTable("reviews"),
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

describe("CatalogService product reviews", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists only approved product reviews with average rating", async () => {
    mockDb.select.mockReturnValueOnce(createSelectChain([
      { id: "review-1", rating: 5, title: "Great", body: "Worked well", createdAt: new Date(), userFirstName: "Ada" },
      { id: "review-2", rating: 3, title: "Ok", body: null, createdAt: new Date(), userFirstName: "Lin" },
    ]));

    await expect(new CatalogService().getProductReviews("product-1")).resolves.toMatchObject({
      total: 2,
      averageRating: 4,
      items: [{ id: "review-1" }, { id: "review-2" }],
    });
  });

  it("creates a pending product review for an authenticated user", async () => {
    mockDb.select
      .mockReturnValueOnce(createSelectChain([{ id: "product-1" }]))
      .mockReturnValueOnce(createSelectChain([]));
    mockDb.insert.mockReturnValueOnce(createInsertChain([{ id: "review-1", status: "pending" }]));

    await expect(
      new CatalogService().createProductReview("product-1", "user-1", {
        rating: 5,
        title: "Great",
        body: "Worked well",
      }),
    ).resolves.toEqual({ id: "review-1", status: "pending" });
  });

  it("rejects ratings outside the allowed one-to-five range", async () => {
    await expect(
      new CatalogService().createProductReview("product-1", "user-1", {
        rating: 6,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockDb.insert).not.toHaveBeenCalled();
  });
});
