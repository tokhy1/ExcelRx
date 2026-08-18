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
    coupons: makeTable("coupons"),
    couponUsage: makeTable("couponUsage"),
    consultations: makeTable("consultations"),
    products: makeTable("products"),
    productVariants: makeTable("productVariants"),
    productImages: makeTable("productImages"),
    categories: makeTable("categories"),
    treatments: makeTable("treatments"),
    inventory: makeTable("inventory"),
    auditLogs: makeTable("auditLogs"),
    featureFlags: makeTable("featureFlags"),
    waitlistEmails: makeTable("waitlistEmails"),
    cmsPages: makeTable("cmsPages"),
    cmsBlocks: makeTable("cmsBlocks"),
    cmsVersions: makeTable("cmsVersions"),
    cmsMenus: makeTable("cmsMenus"),
    cmsMenuItems: makeTable("cmsMenuItems"),
    cmsMedia: makeTable("cmsMedia"),
    blogPosts: makeTable("blogPosts"),
    blogCategories: makeTable("blogCategories"),
    blogTags: makeTable("blogTags"),
    blogPostTags: makeTable("blogPostTags"),
    seoMetadata: makeTable("seoMetadata"),
    questionnaireTemplates: makeTable("questionnaireTemplates"),
    questionnaireQuestions: makeTable("questionnaireQuestions"),
    reviews: makeTable("reviews"),
    supportTickets: makeTable("supportTickets"),
    settings: makeTable("settings"),
    sessions: makeTable("sessions"),
    refreshTokens: makeTable("refreshTokens"),
    AUDIT_ACTIONS: {
      USER_IMPERSONATED: "user.impersonate",
      USER_IMPERSONATION_STOPPED: "user.impersonation_stopped",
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
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue(result),
  };
}

function createDeleteChain() {
  return {
    where: jest.fn().mockResolvedValue(undefined),
  };
}

function createUpdateChain() {
  return {
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockResolvedValue(undefined),
  };
}

function createInsertChain(result: unknown[] = []) {
  return {
    values: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue(result),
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

  it("deletes page SEO metadata, versions, and blocks before deleting a CMS page", async () => {
    await new AdminService().deleteCmsPage("page-1", mockCurrentUser as any);

    expect(deletedTableNames()).toEqual(["seoMetadata", "cmsVersions", "cmsBlocks", "cmsPages"]);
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
