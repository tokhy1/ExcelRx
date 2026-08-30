import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppController } from "./app.controller";
import { FeedController } from "./feed.controller";

describe("App HTTP (integration)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppController, FeedController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /health returns ok", async () => {
    const res = await request(app.getHttpServer()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.service).toBe("excelrx-api");
  });

  it("GET /ready reports a status (degrades gracefully without DB)", async () => {
    const res = await request(app.getHttpServer()).get("/ready");
    expect(res.status).toBe(200);
    expect(["ready", "not_ready"]).toContain(res.body.status);
  });

  it("GET /feed.xml returns RSS when blog posts exist", async () => {
    const res = await request(app.getHttpServer()).get("/feed.xml");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/rss+xml");
    expect(res.text).toContain("<rss");
  });
});
