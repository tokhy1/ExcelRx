import { PrescriptionsService } from "./prescriptions.service";
import { BadRequestException, NotFoundException } from "@nestjs/common";

const mockDb = {
  select: jest.fn(),
  update: jest.fn(),
  insert: jest.fn(),
  transaction: jest.fn(),
};

jest.mock("@excelrx/database", () => ({
  get db() {
    return mockDb;
  },
  consultations: { id: "consultations.id", patientId: "consultations.patientId", treatmentId: "consultations.treatmentId" },
  doctors: { id: "doctors.id", userId: "doctors.userId" },
  inventory: { variantId: "inventory.variantId", quantity: "inventory.quantity", reservedQuantity: "inventory.reservedQuantity" },
  inventoryMovements: { id: "inventoryMovements.id" },
  orderItems: { orderId: "order_items.order_id", variantId: "order_items.variant_id", quantity: "order_items.quantity" },
  orderStatusHistory: { orderId: "osh.order_id" },
  orders: { id: "orders.id", consultationId: "orders.consultationId", status: "orders.status" },
  pharmacists: { id: "pharmacists.id", userId: "pharmacists.userId" },
  prescriptions: {
    id: "prescriptions.id",
    consultationId: "prescriptions.consultationId",
    doctorId: "prescriptions.doctorId",
    pharmacistId: "prescriptions.pharmacistId",
    status: "prescriptions.status",
    validUntil: "prescriptions.validUntil",
    issuedAt: "prescriptions.issuedAt",
    dispensedAt: "prescriptions.dispensedAt",
    pdfUrl: "prescriptions.pdfUrl",
  },
  productVariants: { id: "productVariants.id", productId: "productVariants.productId" },
  products: { id: "products.id", isPrescriptionOnly: "products.isPrescriptionOnly" },
  treatmentProducts: { treatmentId: "treatment_products.treatment_id", productId: "treatment_products.product_id" },
  treatments: { name: "treatments.name" },
  users: { email: "users.email", firstName: "users.firstName", lastName: "users.lastName" },
}));

function createSelectChain(result: unknown[]) {
  const chain: any = {
    from: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue(result),
  };
  // Drizzle query builders are awaitable directly (no .limit() needed), so make
  // the mock thenable too — the dispense order-items query awaits it as-is.
  chain.then = (resolve: any, reject?: any) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

function createUpdateChain(result: unknown[] = []) {
  return {
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue(result),
  };
}

const PHARMACIST_USER = { sub: "pharmacist-user-1", roles: ["Pharmacist"] } as any;

describe("PrescriptionsService.dispense (BUG-21 payment gate)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("throws when the linked order has not been paid (no order)", async () => {
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "pharm-1" }])); // pharmacist lookup
    const tx = {
      select: jest
        .fn()
        .mockReturnValueOnce(createSelectChain([{ id: "rx-1", status: "issued", consultationId: "c-1" }])) // prescription
        .mockReturnValueOnce(createSelectChain([])), // linked order: none
      update: jest.fn(() => createUpdateChain()),
      insert: jest.fn(() => ({ values: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([]) })),
    };
    mockDb.transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(new PrescriptionsService().dispense("rx-1", PHARMACIST_USER)).rejects.toThrow(
      /has not been paid/i,
    );
  });

  it("throws when the linked order is still payment_pending", async () => {
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "pharm-1" }]));
    const tx = {
      select: jest
        .fn()
        .mockReturnValueOnce(createSelectChain([{ id: "rx-1", status: "issued", consultationId: "c-1" }]))
        .mockReturnValueOnce(createSelectChain([{ id: "o-1", status: "payment_pending" }])),
      update: jest.fn(() => createUpdateChain()),
      insert: jest.fn(() => ({ values: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([]) })),
    };
    mockDb.transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(new PrescriptionsService().dispense("rx-1", PHARMACIST_USER)).rejects.toThrow(
      /has not been paid/i,
    );
  });

  it("marks the linked paid order as dispensed and decrements inventory (BUG-23)", async () => {
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "pharm-1" }]));
    const updateCalls: any[] = [];
    const makeUpdate = () => ({
      set: jest.fn((d: any) => {
        updateCalls.push(d);
        return { where: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([{ id: "rx-1", status: "dispensed", quantity: 10 }]) };
      }),
    });
    const selectResults = [
      [{ id: "rx-1", status: "issued", consultationId: "c-1" }], // prescription
      [{ id: "o-1", status: "paid" }], // guard linkedOrder
      [{ id: "o-1", status: "paid" }], // dispense order lookup
      [{ variantId: "v-1", quantity: 2, isPrescriptionOnly: true }], // order items (POM)
    ];
    let selectIdx = 0;
    const tx = {
      select: jest.fn(() => createSelectChain(selectResults[selectIdx++] ?? [])),
      update: jest.fn(() => makeUpdate()),
      insert: jest.fn(() => ({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([]),
          onConflictDoNothing: jest.fn().mockResolvedValue([]),
        }),
      })),
    };
    mockDb.transaction.mockImplementation(async (cb: any) => cb(tx));

    const result = await new PrescriptionsService().dispense("rx-1", PHARMACIST_USER);
    expect(result).toMatchObject({ id: "rx-1", status: "dispensed" });
    // The ORDER (not only the prescription) is advanced to "dispensed".
    expect(updateCalls.some((c) => c.status === "dispensed" && c.updatedAt && !c.pharmacistId)).toBe(true);
    // Inventory decremented for the order's items too.
    expect(updateCalls.length).toBeGreaterThanOrEqual(3);
  });

  it("throws NotFound when the prescription does not exist", async () => {
    mockDb.select.mockReturnValueOnce(createSelectChain([{ id: "pharm-1" }]));
    const tx = {
      select: jest.fn().mockReturnValueOnce(createSelectChain([])),
      update: jest.fn(() => createUpdateChain()),
      insert: jest.fn(() => ({ values: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([]) })),
    };
    mockDb.transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(new PrescriptionsService().dispense("rx-missing", PHARMACIST_USER)).rejects.toThrow(
      NotFoundException,
    );
  });
});
