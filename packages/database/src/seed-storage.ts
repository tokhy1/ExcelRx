import * as fs from "node:fs";
import * as path from "node:path";
import { S3Client, PutObjectCommand, HeadBucketCommand, CreateBucketCommand } from "@aws-sdk/client-s3";
import { db } from "./index";
import { doctors, pharmacists, blogPosts, blogCategories, products, productImages } from "./schema";
import { eq, and } from "drizzle-orm";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json",
};

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_MAP[ext] || "application/octet-stream";
}

function parseMarkdownFrontmatter(content: string) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    return { metadata: {} as Record<string, string>, body: content };
  }

  const [, frontmatter, body] = match;
  const metadata: Record<string, string> = {};

  if (frontmatter) {
    for (const line of frontmatter.split(/\r?\n/)) {
      const colonIdx = line.indexOf(":");
      if (colonIdx !== -1) {
        const key = line.slice(0, colonIdx).trim();
        let val = line.slice(colonIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        metadata[key] = val;
      }
    }
  }

  return { metadata, body: (body || "").trim() };
}

async function ensureBucket(client: S3Client, bucketName: string) {
  // Create the bucket if it doesn't exist yet.
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucketName }));
    console.log(`Bucket ${bucketName} already exists.`);
  } catch (_e) {
    console.log(`Bucket ${bucketName} does not exist. Creating...`);
    try {
      await client.send(new CreateBucketCommand({ Bucket: bucketName }));
      console.log(`Created bucket ${bucketName}.`);
    } catch (createErr) {
      console.warn(`Could not create bucket ${bucketName}: ${(createErr as Error).message}`);
    }
  }
}

async function syncDirectory(
  client: S3Client,
  bucketName: string,
  baseDir: string,
  currentDir: string = baseDir,
  s3Prefix: string = "",
): Promise<Array<{ localPath: string; s3Key: string; mimeType: string }>> {
  const results: Array<{ localPath: string; s3Key: string; mimeType: string }> = [];
  if (!fs.existsSync(currentDir)) return results;

  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      const subResults = await syncDirectory(
        client,
        bucketName,
        baseDir,
        fullPath,
        s3Prefix ? `${s3Prefix}/${entry.name}` : entry.name,
      );
      results.push(...subResults);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      // Strict rejection of GIF files
      if (ext === ".gif") {
        console.warn(`[storage-sync] Skipping disallowed GIF file: ${entry.name}`);
        continue;
      }

      const s3Key = s3Prefix ? `${s3Prefix}/${entry.name}` : entry.name;
      const mimeType = getMimeType(entry.name);
      const fileBuffer = fs.readFileSync(fullPath);

      await client.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: s3Key,
          Body: fileBuffer,
          ContentType: mimeType,
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );

      console.log(`[storage-sync] Uploaded: ${s3Key} (${mimeType}, ${fileBuffer.length} bytes)`);
      results.push({ localPath: fullPath, s3Key, mimeType });
    }
  }

  return results;
}

export async function seedStorage() {
  console.log("=== EXCELRX S3 STORAGE SEED & SYNC ===");

  const s3Endpoint = process.env.S3_ENDPOINT;
  const s3Bucket = process.env.S3_BUCKET || "excelrx-media";
  const s3AccessKey = process.env.S3_ACCESS_KEY;
  const s3SecretKey = process.env.S3_SECRET_KEY;
  const s3Region = process.env.S3_REGION || "eu-west-2";
  const s3ForcePathStyle = process.env.S3_FORCE_PATH_STYLE === "true";
  const s3PublicEndpoint = process.env.S3_PUBLIC_ENDPOINT;

  const isCustomEndpoint = Boolean(s3Endpoint && (s3Endpoint.includes("localhost") || s3Endpoint.includes("minio")));

  const clientConfig: Record<string, any> = {
    region: s3Region,
  };

  if (s3AccessKey && s3SecretKey) {
    clientConfig.credentials = {
      accessKeyId: s3AccessKey,
      secretAccessKey: s3SecretKey,
    };
    clientConfig.endpoint = s3Endpoint || "http://localhost:9000";
    clientConfig.forcePathStyle = s3ForcePathStyle ?? true;
  } else {
    if (s3Endpoint && !isCustomEndpoint) {
      clientConfig.endpoint = s3Endpoint;
    }
    clientConfig.forcePathStyle = s3ForcePathStyle || false;
  }

  const s3Client = new S3Client(clientConfig);

  await ensureBucket(s3Client, s3Bucket);

  // Path to local public assets directory
  const rootDir = path.resolve(__dirname, "../../..");
  const publicDir = path.join(rootDir, "apps/web/public");
  const uploadsDir = path.join(publicDir, "uploads");
  const logosDir = path.join(publicDir, "logos");
  const imagesDir = path.join(publicDir, "images");

  let totalUploaded = 0;

  // 1. Sync Logos (e.g. Logo 1.svg, Logo 2.svg, png/svg subfolders)
  if (fs.existsSync(logosDir)) {
    console.log(`[storage-sync] Scanning logos from: ${logosDir}`);
    const logos = await syncDirectory(s3Client, s3Bucket, logosDir, logosDir, "public/logos");
    totalUploaded += logos.length;
  }

  // 2. Sync Images (e.g. team photos, banners)
  if (fs.existsSync(imagesDir)) {
    console.log(`[storage-sync] Scanning images from: ${imagesDir}`);
    const images = await syncDirectory(s3Client, s3Bucket, imagesDir, imagesDir, "public/images");
    totalUploaded += images.length;
  }

  // 3. Sync Uploads (products, blogs, team uploads)
  if (fs.existsSync(uploadsDir)) {
    console.log(`[storage-sync] Scanning uploads from: ${uploadsDir}`);
    const uploads = await syncDirectory(s3Client, s3Bucket, uploadsDir, uploadsDir, "public/uploads");
    totalUploaded += uploads.length;

    // Also mirror uploads/team to public/team for direct key access
    const teamUploadsDir = path.join(uploadsDir, "team");
    if (fs.existsSync(teamUploadsDir)) {
      const teamFiles = await syncDirectory(s3Client, s3Bucket, teamUploadsDir, teamUploadsDir, "public/team");
      totalUploaded += teamFiles.length;
    }
  }

  // 4. Sync root public icons/favicons
  if (fs.existsSync(publicDir)) {
    const rootFiles = fs.readdirSync(publicDir, { withFileTypes: true });
    for (const file of rootFiles) {
      if (file.isFile() && (file.name.endsWith(".svg") || file.name.endsWith(".ico") || file.name.endsWith(".png"))) {
        const fullPath = path.join(publicDir, file.name);
        const fileBuffer = fs.readFileSync(fullPath);
        const mimeType = getMimeType(file.name);
        await s3Client.send(
          new PutObjectCommand({
            Bucket: s3Bucket,
            Key: `public/${file.name}`,
            Body: fileBuffer,
            ContentType: mimeType,
            CacheControl: "public, max-age=31536000, immutable",
          }),
        );
        totalUploaded++;
      }
    }
  }

  console.log(`[storage-sync] Successfully synced ${totalUploaded} total objects to bucket ${s3Bucket} under public/`);

  // Base URL calculation for public assets
  let publicBaseUrl: string;
  if (s3PublicEndpoint) {
    const cleanEndpoint = s3PublicEndpoint.replace(/\/$/, "");
    if (isCustomEndpoint) {
      try {
        const u = new URL(cleanEndpoint);
        publicBaseUrl = u.pathname.includes(s3Bucket) ? cleanEndpoint : `${cleanEndpoint}/${s3Bucket}`;
      } catch {
        publicBaseUrl = `${cleanEndpoint}/${s3Bucket}`;
      }
    } else {
      publicBaseUrl = cleanEndpoint;
    }
  } else if (isCustomEndpoint) {
    publicBaseUrl = `${(s3Endpoint || "http://localhost:9000").replace(/\/$/, "")}/${s3Bucket}`;
  } else {
    publicBaseUrl = `https://${s3Bucket}.s3.${s3Region}.amazonaws.com`;
  }

  // 1. Link Team Portraits
  const doctorImgUrl = `${publicBaseUrl}/public/team/dr-zubair-wani.jpg`;

  await db
    .update(pharmacists)
    .set({ updatedAt: new Date() })
    .where(eq(pharmacists.gphcNumber, "2231157"));

  await db
    .update(doctors)
    .set({ signatureImageUrl: doctorImgUrl, updatedAt: new Date() })
    .where(eq(doctors.gmcNumber, "7042110"));

  console.log("[db-link] Linked Superintendent & Prescriber S3 portraits to database.");

  // 2. Sync Markdown Blog Articles
  const articlesDir = path.join(uploadsDir, "blogs/articles");
  if (fs.existsSync(articlesDir)) {
    const articleFiles = fs.readdirSync(articlesDir).filter((f) => f.endsWith(".md"));

    for (const file of articleFiles) {
      const filePath = path.join(articlesDir, file);
      const rawContent = fs.readFileSync(filePath, "utf-8");
      const { metadata, body } = parseMarkdownFrontmatter(rawContent);

      const slug = metadata.slug || path.basename(file, ".md");
      const title = metadata.title || slug;
      const excerpt = metadata.excerpt || "";
      const readingTimeMinutes = parseInt(metadata.readingTimeMinutes || "5", 10);
      const categoryName = metadata.category || "General";

      // Ensure category exists
      let [cat] = await db
        .select()
        .from(blogCategories)
        .where(eq(blogCategories.slug, categoryName.toLowerCase().replace(/\s+/g, "-")))
        .limit(1);

      if (!cat) {
        [cat] = await db
          .insert(blogCategories)
          .values({
            name: categoryName,
            slug: categoryName.toLowerCase().replace(/\s+/g, "-"),
          })
          .returning();
      }

      // Upsert blog post
      const [existingPost] = await db
        .select()
        .from(blogPosts)
        .where(eq(blogPosts.slug, slug))
        .limit(1);

      if (existingPost) {
        await db
          .update(blogPosts)
          .set({
            title,
            excerpt,
            content: body,
            categoryId: cat?.id ?? null,
            status: "published",
            readingTimeMinutes,
            updatedAt: new Date(),
          })
          .where(eq(blogPosts.id, existingPost.id));
        console.log(`[db-link] Updated blog post: ${slug}`);
      } else {
        await db.insert(blogPosts).values({
          title,
          slug,
          excerpt,
          content: body,
          categoryId: cat?.id ?? null,
          status: "published",
          publishedAt: new Date(),
          readingTimeMinutes,
        });
        console.log(`[db-link] Created blog post: ${slug}`);
      }
    }
  }

  // 3. Sync Catalog Product Images
  const productsDir = path.join(uploadsDir, "products");
  if (fs.existsSync(productsDir)) {
    const productFiles = fs.readdirSync(productsDir).filter((f) => {
      const ext = path.extname(f).toLowerCase();
      return [".jpg", ".jpeg", ".png", ".webp"].includes(ext);
    });

    for (const file of productFiles) {
      const ext = path.extname(file);
      const fileBase = path.basename(file, ext);

      const [matchedProduct] = await db
        .select({ id: products.id, name: products.name, slug: products.slug })
        .from(products)
        .where(eq(products.slug, fileBase))
        .limit(1);

      if (matchedProduct) {
        const imgUrl = `${publicBaseUrl}/public/products/${file}`;
        const [existingImg] = await db
          .select()
          .from(productImages)
          .where(and(eq(productImages.productId, matchedProduct.id), eq(productImages.url, imgUrl)))
          .limit(1);

        if (!existingImg) {
          await db.insert(productImages).values({
            productId: matchedProduct.id,
            url: imgUrl,
            altText: `${matchedProduct.name} package presentation`,
            orderIndex: 0,
          });
          console.log(`[db-link] Linked product image ${file} to product ${matchedProduct.slug}`);
        }
      }
    }
  }

  console.log("=== S3 STORAGE SEED & SYNC COMPLETED SUCCESSFULLY ===");
}

if (require.main === module) {
  seedStorage()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[storage-sync] Fatal error:", err);
      process.exit(1);
    });
}
