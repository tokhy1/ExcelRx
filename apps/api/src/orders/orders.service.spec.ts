import { OrdersService } from "./orders.service";
import { BadRequestException } from "@nestjs/common";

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
  orderStatusHistory: { orderId: "osh.order_id" },
  orders: { id: "orders.id", status: "orders.status" },
}));

function createSelectChain(result: unknown[]) {
  const chain: any = {
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue(result),
  };
  chain.then = (resolve: any, reject?: any) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

describe("OrdersService.updateStatus (BUG-24 state machine)", () => {
  let service: OrdersService;
  let currentStatus = "paid";
  let updatedStatus: string | null = null;

  beforeEach(() => {
    currentStatus = "paid";
    updatedStatus = null;
    mockDb.select.mockImplementation(() => createSelectChain([{ id: "o-1", status: currentStatus }]));
    const updateChain = {
      set: jest.fn((d: any) => {
        updatedStatus = d.status;
        return { where: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([{ id: "o-1" }]) };
      }),
    };
    const tx = {
      update: jest.fn(() => updateChain),
      insert: jest.fn(() => ({ values: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([]) })),
    };
    mockDb.transaction.mockImplementation(async (cb: any) => cb(tx));
    service = new OrdersService();
  });

  it("rejects an invalid transition (payment_pending -> dispensed)", async () => {
    currentStatus = "payment_pending";
    await expect(service.updateStatus("o-1", { status: "dispensed" })).rejects.toThrow(BadRequestException);
  });

  it("rejects transitioning a terminal order (completed -> paid)", async () => {
    currentStatus = "completed";
    await expect(service.updateStatus("o-1", { status: "paid" })).rejects.toThrow(BadRequestException);
  });

  it("allows the full valid lifecycle payment_pending -> completed", async () => {
    const lifecycle = ["paid", "processing", "dispensed", "shipped", "delivered", "completed"];
    let from = "payment_pending";
    for (const to of lifecycle) {
      currentStatus = from;
      await service.updateStatus("o-1", { status: to, changedBy: "u", note: "t" });
      expect(updatedStatus).toBe(to);
      from = to;
    }
  });

  it("treats processing as a valid optional step between paid and dispensed", async () => {
    currentStatus = "paid";
    await service.updateStatus("o-1", { status: "processing" });
    expect(updatedStatus).toBe("processing");
    currentStatus = "processing";
    await service.updateStatus("o-1", { status: "dispensed" });
    expect(updatedStatus).toBe("dispensed");
  });
});
