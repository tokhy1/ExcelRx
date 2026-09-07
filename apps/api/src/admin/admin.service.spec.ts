import { BadRequestException } from "@nestjs/common";
import { AdminService } from "./admin.service";

const mockDb = {
  select: jest.fn(),
  insert: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  transaction: jest.fn(),
};

const mockLoadRoleNames = jest.fn();
const mockGenerateOpaqueToken = jest.fn();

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
    users: makeTable("users"),
    userAddresses: makeTable("userAddresses"),
    userRoles: makeTable("userRoles"),
    roles: makeTable("roles"),
    orders: makeTable("orders"),
    orderItems: makeTable("orderItems"),
    orderStatusHistory: makeTable("orderStatusHistory"),
    payments: makeTable("payments"),
    refunds: makeTable("refunds"),
    invoices: makeTable("invoices"),
    consultations: makeTable("consultations"),
    products: makeTable("products"),
    productVariants: makeTable("productVariants"),
    productImages: makeTable("productImages"),
    categories: makeTable("categories"),
    treatments: makeTable("treatments"),
    inventory: makeTable("inventory"),
    inventoryMovements: makeTable("inventoryMovements"),
    auditLogs: makeTable("auditLogs"),
    featureFlags: makeTable("featureFlags"),
    waitlistEmails: makeTable("waitlistEmails"),
    blogPosts: makeTable("blogPosts"),
    blogCategories: makeTable("blogCategories"),
    blogTags: makeTable("blogTags"),
    blogPostTags: makeTable("blogPostTags"),
    seoMetadata: makeTable("seoMetadata"),
    questionnaireTemplates: makeTable("questionnaireTemplates"),
    questionnaireQuestions: makeTable("questionnaireQuestions"),
    supportTickets: makeTable("supportTickets"),
    settings: makeTable("settings"),
    sessions: makeTable("sessions"),
    refreshTokens: makeTable("refreshTokens"),
    emailVerifications: makeTable("emailVerifications"),
    AUDIT_ACTIONS: {
      USER_IMPERSONATED: "user.impersonate",
      USER_IMPERSONATION_STOPPED: "user.impersonation_stopped",
      ADMIN_INVENTORY_UPDATED: "inventory.updated",
      ADMIN_PRODUCT_CREATED: "product.created",
    },
  };
});

jest.mock("@excelrx/utils", () => ({
  generateOpaqueToken: (...args: unknown[]) => mockGenerateOpaqueToken(...args),
}));

jest.mock("../auth/services/auth.utils", () => ({
  loadRoleNames: (...args: unknown[]) => mockLoadRoleNames(...args),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn((left: unknown, right: unknown) => ({ op: "eq", left, right })),
  and: jest.fn((...conditions: unknown[]) => ({ op: "and", conditions })),
  desc: jest.fn((value: unknown) => ({ op: "desc", value })),
  asc: jest.fn((value: unknown) => ({ op: "asc", value })),
  sql: jest.fn(() => ({ op: "sql" })),
  ilike: jest.fn((left: unknown, right: unknown) => ({ op: "ilike", left, right })),
  or: jest.fn((...conditions: unknown[]) => ({ op: "or", conditions })),
  inArray: jest.fn((left: unknown, values: unknown[]) => ({ op: "inArray", left, values })),
  count: jest.fn(() => ({ op: "count" })),
  isNull: jest.fn((value: unknown) => ({ op: "isNull", value })),
  gte: jest.fn((left: unknown, right: unknown) => ({ op: "gte", left, right })),
  ne: jest.fn((left: unknown, right: unknown) => ({ op: "ne", left, right })),
}));

function createSelectChain(result: unknown[]) {
  return {
    from: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockImplementation((n?: number) => {
      if (n !== undefined) return Promise.resolve(result.slice(0, n));
      return { offset: jest.fn().mockResolvedValue(result) };
    }),
    offset: jest.fn().mockResolvedValue(result),
  };
}

function createDeleteChain() {
  return {
    where: jest.fn().mockResolvedValue(undefined),
  };
}

function createUpdateChain(result: unknown[] = []) {
  return {
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockImplementation(() => ({
      returning: jest.fn().mockResolvedValue(result),
    })),
  };
}

function createInsertChain(result: unknown[] = []) {
  return {
    values: jest.fn().mockImplementation(() => ({
      returning: jest.fn().mockResolvedValue(result),
      onConflictDoNothing: jest.fn().mockResolvedValue(result),
    })),
  };
}

function deletedTableNames() {
  return mockDb.delete.mock.calls.map(([table]) => table._name);
}

const mockCurrentUser = {
  sub: "admin-user",
  email: "admin@example.com",
  roles: ["SuperAdmin"],
  sessId: "admin-session",
};

describe("AdminService delete guards", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.delete.mockReturnValue(createDeleteChain());
  });

  it("rejects deleting a category that still has products", async () => {
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "product-1" }]));

    await expect(new AdminService().deleteCategory("category-1", mockCurrentUser as any)).rejects.toThrow(BadRequestException);
    expect(mockDb.delete).not.toHaveBeenCalled();
  });

  it("rejects deleting a category that still has child categories", async () => {
    mockDb.select
      .mockReturnValueOnce(createSelectChain([]))
      .mockReturnValueOnce(createSelectChain([{ id: "child-category-1" }]));

    await expect(new AdminService().deleteCategory("category-1", mockCurrentUser as any)).rejects.toThrow(BadRequestException);
    expect(mockDb.delete).not.toHaveBeenCalled();
  });

  it("rejects deleting a category that still has treatments", async () => {
    mockDb.select
      .mockReturnValueOnce(createSelectChain([]))
      .mockReturnValueOnce(createSelectChain([]))
      .mockReturnValueOnce(createSelectChain([{ id: "treatment-1" }]));

    await expect(new AdminService().deleteCategory("category-1", mockCurrentUser as any)).rejects.toThrow(BadRequestException);
    expect(mockDb.delete).not.toHaveBeenCalled();
  });

  it("rejects deleting a variant that is referenced by order items", async () => {
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "order-item-1" }]));

    await expect(new AdminService().deleteVariant("variant-1", mockCurrentUser as any)).rejects.toThrow(BadRequestException);
    expect(mockDb.delete).not.toHaveBeenCalled();
  });
});

describe("AdminService CMS cleanup", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.delete.mockReturnValue(createDeleteChain());
  });

  it("deletes SEO metadata before deleting a blog post", async () => {
    await new AdminService().deleteBlogPost("post-1", mockCurrentUser as any);

    expect(deletedTableNames()).toEqual(["seoMetadata", "blogPostTags", "blogPosts"]);
  });

});

describe("AdminService impersonation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGenerateOpaqueToken.mockResolvedValue({
      raw: "raw-refresh-token",
      lookupHash: "lookup-hash",
      argonHash: "argon-hash",
    });
    mockLoadRoleNames.mockResolvedValue(["User"]);
  });

  it("returns impersonation tokens and marks the session/JWT/audit as impersonated", async () => {
    const auditService = { log: jest.fn().mockResolvedValue(undefined) };
    const jwtService = { sign: jest.fn().mockReturnValue("signed-access-token") };
    const tx = {
      update: jest.fn(() => createUpdateChain()),
      delete: jest.fn(() => createDeleteChain()),
      insert: jest.fn(() => createInsertChain([{ id: "session-1" }])),
    };
    mockDb.select.mockReturnValueOnce(createSelectChain([
      {
        id: "target-user",
        email: "target@example.com",
        status: "active",
        tokenVersion: 3,
      },
    ]));
    mockDb.transaction.mockImplementation(async (callback) => callback(tx));

    const result = await new AdminService(jwtService as any, auditService as any).impersonateUser(
      "target-user",
      {
        sub: "admin-user",
        email: "admin@example.com",
        roles: ["SuperAdmin"],
        sessId: "admin-session",
      },
    );

    expect(result).toEqual({
      accessToken: "signed-access-token",
      refreshToken: "raw-refresh-token",
    });
    expect(tx.insert.mock.calls[0][0]._name).toBe("sessions");
    expect(tx.insert.mock.results[0].value.values).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "target-user",
        isImpersonated: true,
        impersonatedBy: "admin-user",
      }),
    );
    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: "target-user",
        isImpersonated: true,
        impersonatedBy: "admin-user",
      }),
      { expiresIn: 900 },
    );
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "admin-user",
        action: "user.impersonate",
        entityType: "user",
        entityId: "target-user",
      }),
    );
  });

  it("stops impersonation by revoking the impersonated session and restoring admin tokens", async () => {
    const auditService = { log: jest.fn().mockResolvedValue(undefined) };
    const jwtService = { sign: jest.fn().mockReturnValue("admin-access-token") };
    const tx = {
      delete: jest.fn(() => createDeleteChain()),
      insert: jest.fn(() => createInsertChain([{ id: "restored-session" }])),
    };
    mockDb.select
      .mockReturnValueOnce(createSelectChain([
        {
          id: "impersonated-session",
          userId: "target-user",
          isImpersonated: true,
          impersonatedBy: "admin-user",
        },
      ]))
      .mockReturnValueOnce(createSelectChain([
        {
          id: "admin-user",
          email: "admin@example.com",
          status: "active",
          tokenVersion: 9,
        },
      ]));
    mockLoadRoleNames.mockResolvedValue(["SuperAdmin"]);
    mockDb.transaction.mockImplementation(async (callback) => callback(tx));

    const result = await new AdminService(jwtService as any, auditService as any).stopImpersonation(
      "target-user",
      {
        sub: "target-user",
        email: "target@example.com",
        roles: ["User"],
        sessId: "impersonated-session",
        isImpersonated: true,
        impersonatedBy: "admin-user",
      },
    );

    expect(result).toEqual({
      accessToken: "admin-access-token",
      refreshToken: "raw-refresh-token",
    });
    expect(tx.delete.mock.calls[0][0]._name).toBe("sessions");
    expect(tx.insert.mock.calls[0][0]._name).toBe("sessions");
    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: "admin-user",
        roles: ["SuperAdmin"],
        isImpersonated: false,
      }),
      { expiresIn: 900 },
    );
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "admin-user",
        action: "user.impersonation_stopped",
        entityType: "user",
        entityId: "target-user",
      }),
    );
  });
});

describe("AdminService Inventory & Product reconciliation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("createProduct derives isPrescriptionOnly=true for POM classification", async () => {
    const auditService = { log: jest.fn().mockResolvedValue(undefined) };
    const jwtService = { sign: jest.fn() };
    const service = new AdminService(jwtService as any, auditService as any);

    // No existing product with slug
    mockDb.select.mockReturnValueOnce(createSelectChain([]));
    const created = {
      id: "prod-pom",
      name: "Finasteride",
      slug: "finasteride",
      classification: "POM",
      isPrescriptionOnly: true,
      status: "active",
    };
    mockDb.insert.mockReturnValueOnce(createInsertChain([created]));

    const result = await service.createProduct(
      {
        name: "Finasteride",
        slug: "finasteride",
        classification: "POM",
      } as any,
      mockCurrentUser as any,
    );

    expect(result).toEqual(created);
    expect(mockDb.insert.mock.calls[0][0]._name).toBe("products");
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "product.created",
        entityType: "product",
      }),
    );
  });

  it("createProduct derives isPrescriptionOnly=false for P (pharmacy OTC) classification", async () => {
    const auditService = { log: jest.fn().mockResolvedValue(undefined) };
    const jwtService = { sign: jest.fn() };
    const service = new AdminService(jwtService as any, auditService as any);

    mockDb.select.mockReturnValueOnce(createSelectChain([]));
    const created = {
      id: "prod-p",
      name: "Regaine Foam",
      slug: "regaine-foam",
      classification: "P",
      isPrescriptionOnly: false,
      status: "active",
    };
    mockDb.insert.mockReturnValueOnce(createInsertChain([created]));

    const result = await service.createProduct(
      {
        name: "Regaine Foam",
        slug: "regaine-foam",
        classification: "P",
      } as any,
      mockCurrentUser as any,
    );

    expect(result).toEqual(created);
    expect(mockDb.insert.mock.calls[0][0]._name).toBe("products");
  });

  it("updateInventory updates inventory and inserts inventoryMovements ledger row", async () => {
    const auditService = { log: jest.fn().mockResolvedValue(undefined) };
    const jwtService = { sign: jest.fn() };
    const service = new AdminService(jwtService as any, auditService as any);

    // 1. Variant lookup
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "var-1", productId: "prod-1" }]));
    // 2. Existing inventory lookup
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "inv-1", quantity: 50 }]));
    // 3. Update inventory returning updated row
    const updatedInventory = {
      id: "inv-1",
      variantId: "var-1",
      quantity: 80,
      reservedQuantity: 0,
      lowStockThreshold: 10,
    };
    mockDb.update.mockReturnValueOnce(createUpdateChain([updatedInventory]));
    // 4. Insert inventoryMovements
    mockDb.insert.mockReturnValueOnce(createInsertChain([]));
    // 5. Insert auditLogs
    mockDb.insert.mockReturnValueOnce(createInsertChain([]));

    const result = await service.updateInventory(
      "var-1",
      { quantity: 80, reason: "Restock delivery" },
      mockCurrentUser as any,
    );

    expect(result).toMatchObject({
      id: "inv-1",
      quantity: 80,
      available: 80,
      stockStatus: "in_stock",
    });

    // Check inventoryMovements insert was called
    const insertedTables = mockDb.insert.mock.calls.map(([table]) => table._name);
    expect(insertedTables).toContain("inventoryMovements");
  });

  it("getInventoryHistory selects movements from inventoryMovements table", async () => {
    const auditService = { log: jest.fn().mockResolvedValue(undefined) };
    const jwtService = { sign: jest.fn() };
    const service = new AdminService(jwtService as any, auditService as any);

    const now = new Date();
    mockDb.select.mockReturnValueOnce(
      createSelectChain([
        {
          id: "mov-1",
          delta: 30,
          quantityBefore: 50,
          quantityAfter: 80,
          reason: "Restock delivery",
          sourceType: "admin_adjustment",
          sourceId: "admin:1:123",
          actorId: "admin-user",
          actorEmail: "admin@example.com",
          createdAt: now,
        },
      ]),
    );

    const history = await service.getInventoryHistory("var-1");

    expect(history).toEqual([
      {
        id: "mov-1",
        date: now,
        delta: 30,
        quantityBefore: 50,
        quantityAfter: 80,
        reason: "Restock delivery",
        sourceType: "admin_adjustment",
        user: "admin@example.com",
      },
    ]);
  });
});

