import "dotenv/config";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { db } from "./client";
import { productImages, products } from "./schema/catalog";
import { eq } from "drizzle-orm";

const PHOTO_IDS: Record<string, string> = {
  "finasteride-1mg-tablets": "photo-1584308666744-24d54496f807",
  "minoxidil-5-solution": "photo-1587854692152-cbe660dbde88",
  "sildenafil-50mg-tablets": "photo-1550572017-edd951b55104",
  "tadalafil-10mg-tablets": "photo-1631549916768-4119b2e5f926",
  "cetirizine-10mg-tablets": "photo-1559757175-5700dde675bc",
};

const FALLBACK_IDS = [
  "photo-1584308666744-24d54496f807",
  "photo-1587854692152-cbe660dbde88",
  "photo-1550572017-edd951b55104",
  "photo-1631549916768-4119b2e5f926",
  "photo-1559757175-5700dde675bc",
];

async function downloadImage(photoId: string): Promise<Buffer | null> {
  const url = `https://images.unsplash.com/${photoId}?w=800&h=600&fit=crop&q=80`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

function createPlaceholderSvg(label: string): Buffer {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <rect width="800" height="600" fill="#f0f7f3"/>
    <rect x="200" y="150" width="400" height="300" rx="20" fill="#d9ede1"/>
    <text x="400" y="310" text-anchor="middle" font-family="system-ui,sans-serif" font-size="24" fill="#1a5c3a" font-weight="600">${label}</text>
    <text x="400" y="340" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" fill="#5a5a5a">ExcelRx Pharmacy</text>
  </svg>`;
  return Buffer.from(svg);
}

async function main() {
  console.log("=== ExcelRx Image Seed ===\n");

  const client = new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT || "http://localhost:9000",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY || "minioadmin",
      secretAccessKey: process.env.S3_SECRET_KEY || "minioadmin",
    },
    forcePathStyle: true,
  });

  const bucket = process.env.S3_BUCKET || "excelrx-media";
  const allProducts = await db.select({ id: products.id, slug: products.slug, name: products.name }).from(products).where(eq(products.status, "active"));

  console.log(`Found ${allProducts.length} active products\n`);

  for (let i = 0; i < allProducts.length; i++) {
    const product = allProducts[i]!;
    const photoId = PHOTO_IDS[product.slug] || FALLBACK_IDS[i % FALLBACK_IDS.length];
    console.log(`Processing ${product.slug}...`);

    let imageBuffer = await downloadImage(photoId);
    let contentType = "image/jpeg";
    let ext = "jpg";

    if (!imageBuffer) {
      console.log(`  Download failed, using SVG placeholder`);
      imageBuffer = createPlaceholderSvg(product.name);
      contentType = "image/svg+xml";
      ext = "svg";
    }

    const key = `products/${product.slug}/main.${ext}`;
    const s3Endpoint = process.env.S3_ENDPOINT || "http://localhost:9000";
    const imageUrl = `${s3Endpoint}/${bucket}/${key}`;

    try {
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: imageBuffer,
        ContentType: contentType,
      }));
      console.log(`  Uploaded: ${key}`);

      const [existing] = await db.select().from(productImages).where(eq(productImages.productId, product.id)).limit(1);
      if (existing) {
        await db.update(productImages).set({ url: imageUrl, altText: product.name }).where(eq(productImages.id, existing.id));
        console.log(`  Updated DB record`);
      } else {
        await db.insert(productImages).values({ productId: product.id, url: imageUrl, altText: product.name, orderIndex: 0 });
        console.log(`  Inserted DB record`);
      }
    } catch (err) {
      console.log(`  Error: ${(err as Error).message}`);
      const fallbackUrl = `https://images.unsplash.com/${photoId}?w=800&h=600&fit=crop&q=80`;
      try {
        const [existing] = await db.select().from(productImages).where(eq(productImages.productId, product.id)).limit(1);
        if (existing) {
          await db.update(productImages).set({ url: fallbackUrl, altText: product.name }).where(eq(productImages.id, existing.id));
        } else {
          await db.insert(productImages).values({ productId: product.id, url: fallbackUrl, altText: product.name, orderIndex: 0 });
        }
        console.log(`  Set Unsplash URL as fallback`);
      } catch (dbErr) {
        console.log(`  DB fallback also failed: ${(dbErr as Error).message}`);
      }
    }
  }

  console.log("\n=== Image seed complete ===");
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
