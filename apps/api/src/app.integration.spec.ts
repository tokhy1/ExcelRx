import { Test } from "@nestjs/testing";
import { AppController } from "./app.controller";
import { FeedController } from "./feed.controller";
import { db } from "@excelrx/database";

jest.mock("@excelrx/database", () => {
  const actual = jest.requireActual("@excelrx/database");
  return {
    ...actual,
    db: {
      ...actual.db,
      execute: jest.fn().mockResolvedValue([{ 1: 1 }]),
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          orderBy: jest.fn().mockReturnValue([]),
          where: jest.fn().mockReturnValue({
            orderBy: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      }),
    },
  };
});

describe("AppController & FeedController", () => {
  let appController: AppController;
  let feedController: FeedController;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppController, FeedController],
    }).compile();

    appController = moduleRef.get<AppController>(AppController);
    feedController = moduleRef.get<FeedController>(FeedController);
  });

  it("healthCheck returns ok", () => {
    const res = appController.healthCheck();
    expect(res.status).toBe("ok");
    expect(res.service).toBe("excelrx-api");
  });

  it("readiness reports status gracefully", async () => {
    const res = await appController.readiness();
    expect(["ready", "not_ready"]).toContain(res.status);
    expect(res.service).toBe("excelrx-api");
  });

  it("feed returns valid RSS xml", async () => {
    const xml = await feedController.feed();
    expect(xml).toContain("<?xml");
    expect(xml).toContain("<rss");
    expect(xml).toContain("Excel Rx Health Blog");
  });
});
