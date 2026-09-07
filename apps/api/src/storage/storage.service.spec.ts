import { ConfigService } from "@nestjs/config";
import { NestStorageService } from "@excelrx/storage/nestjs";

describe("StorageService", () => {
  let service: NestStorageService;
  let mockConfigService: jest.Mocked<Partial<ConfigService>>;

  const createService = (configValues: Record<string, string | undefined>) => {
    mockConfigService = {
      get: jest.fn((key: string, defaultValue?: any) => {
        return configValues[key] !== undefined ? configValues[key] : defaultValue;
      }) as any,
    };
    return new NestStorageService(mockConfigService as ConfigService);
  };

  describe("Endpoint & URL Resolution with S3_PUBLIC_ENDPOINT", () => {
    it("should use S3_PUBLIC_ENDPOINT in custom/MinIO mode", () => {
      service = createService({
        S3_ENDPOINT: "http://minio:9000",
        S3_PUBLIC_ENDPOINT: "http://localhost:9000",
        S3_BUCKET: "excelrx-media",
        S3_ACCESS_KEY: "minioadmin",
        S3_SECRET_KEY: "minioadmin",
        S3_FORCE_PATH_STYLE: "true",
      });

      expect(service.getPublicEndpoint()).toBe("http://localhost:9000");
      const url = service.buildPublicUrl("public/products/item-123.jpg");
      expect(url).toBe("http://localhost:9000/excelrx-media/public/products/item-123.jpg");
    });

    it("should avoid duplicate bucket in URL if S3_PUBLIC_ENDPOINT already contains bucket", () => {
      service = createService({
        S3_ENDPOINT: "http://minio:9000",
        S3_PUBLIC_ENDPOINT: "http://localhost:9000/excelrx-media",
        S3_BUCKET: "excelrx-media",
        S3_ACCESS_KEY: "minioadmin",
        S3_SECRET_KEY: "minioadmin",
        S3_FORCE_PATH_STYLE: "true",
      });

      const url = service.buildPublicUrl("public/products/item-123.jpg");
      expect(url).toBe("http://localhost:9000/excelrx-media/public/products/item-123.jpg");
    });

    it("should support CDN / production domain as S3_PUBLIC_ENDPOINT", () => {
      service = createService({
        S3_BUCKET: "excelrx-media",
        S3_REGION: "eu-west-2",
        S3_PUBLIC_ENDPOINT: "https://cdn.excelrx.co.uk",
      });

      expect(service.getPublicEndpoint()).toBe("https://cdn.excelrx.co.uk");
      const url = service.buildPublicUrl("public/products/sample.png");
      expect(url).toBe("https://cdn.excelrx.co.uk/public/products/sample.png");
    });
  });

  describe("Key extraction (getKeyFromUrl)", () => {
    beforeEach(() => {
      service = createService({
        S3_ENDPOINT: "http://localhost:9000",
        S3_PUBLIC_ENDPOINT: "http://localhost:9000",
        S3_BUCKET: "excelrx-media",
        S3_ACCESS_KEY: "minioadmin",
        S3_SECRET_KEY: "minioadmin",
      });
    });

    it("should extract key from path-style MinIO URL", () => {
      const url = "http://localhost:9000/excelrx-media/public/products/med-1.jpg";
      expect(service.getKeyFromUrl(url)).toBe("public/products/med-1.jpg");
    });

    it("should extract private key without stripping folder path", () => {
      const url = "http://localhost:9000/excelrx-media/private/invoices/invoice-1001.pdf";
      expect(service.getKeyFromUrl(url)).toBe("private/invoices/invoice-1001.pdf");
    });

    it("should return the key as-is if already a relative key", () => {
      expect(service.getKeyFromUrl("public/team/dr-zubair.jpg")).toBe("public/team/dr-zubair.jpg");
      expect(service.getKeyFromUrl("private/invoices/inv-1.pdf")).toBe("private/invoices/inv-1.pdf");
    });

    it("should extract key from CDN URL", () => {
      const url = "https://cdn.excelrx.co.uk/public/blogs/images/article-1.webp";
      expect(service.getKeyFromUrl(url)).toBe("public/blogs/images/article-1.webp");
    });
  });

  describe("Public vs Private folder prefixing", () => {
    let putCommandSpy: jest.SpyInstance;

    beforeEach(() => {
      service = createService({
        S3_ENDPOINT: "http://localhost:9000",
        S3_PUBLIC_ENDPOINT: "http://localhost:9000",
        S3_BUCKET: "excelrx-media",
        S3_ACCESS_KEY: "minioadmin",
        S3_SECRET_KEY: "minioadmin",
      });
      putCommandSpy = jest.spyOn((service as any).s3, "send").mockResolvedValue({} as any);
    });

    afterEach(() => {
      putCommandSpy.mockRestore();
    });

    it("uploadPublicFile should store in public/ folder", async () => {
      const res = await service.uploadPublicFile(Buffer.from("data"), "test.jpg", "image/jpeg", "products");
      expect(res.key).toMatch(/^public\/products\/[a-f0-9-]+\.jpg$/);
      expect(res.url).toContain("http://localhost:9000/excelrx-media/public/products/");
    });

    it("uploadPrivateFile should store in private/ folder", async () => {
      const res = await service.uploadPrivateFile(Buffer.from("pdf"), "invoice.pdf", "application/pdf", "invoices");
      expect(res.key).toMatch(/^private\/invoices\/[a-f0-9-]+\.pdf$/);
      expect(res.url).toBe(res.key);
    });

    it("uploadFile with isPublic=false should route to private/", async () => {
      const res = await service.uploadFile(Buffer.from("doc"), "rec.pdf", "application/pdf", "prescriptions", false);
      expect(res.key).toMatch(/^private\/prescriptions\/[a-f0-9-]+\.pdf$/);
    });

    it("uploadFile with invoices folder should route to private/", async () => {
      const res = await service.uploadFile(Buffer.from("doc"), "inv.pdf", "application/pdf", "invoices");
      expect(res.key).toMatch(/^private\/invoices\/[a-f0-9-]+\.pdf$/);
    });
  });
});
