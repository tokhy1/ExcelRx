import * as fs from "node:fs";
import * as path from "node:path";
import { StorageService, StorageKeys, syncLocalDirectoryToS3 } from "@excelrx/storage";
import { db } from "./index";
import { doctors, pharmacists, blogPosts, blogCategories, products, productImages } from "./schema";
import { eq, and } from "drizzle-orm";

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

export async function seedStorage() {
  console.log("=== EXCELRX S3 STORAGE SEED & SYNC (Unified @excelrx/storage) ===");

  const storageService = new StorageService();
  const bucketName = storageService.getBucket();

  await storageService.ensureBucket();
  await storageService.ensurePublicReadPolicy();

  // Path to canonical storage seed assets directory
  const rootDir = path.resolve(__dirname, "../../..");
  const storageAssetsDir = path.join(rootDir, "packages/storage/assets");
  const logosDir = path.join(storageAssetsDir, "logos");
  const teamDir = path.join(storageAssetsDir, "team");
  const blogsDir = path.join(storageAssetsDir, "blogs");

  let totalUploaded = 0;

  // 0. Clean up legacy orphan files directly in the root public/ prefix (e.g. public/<uuid>.*)
  try {
    const existingPublic = await storageService.listObjects("public/");
    const orphanKeysToDelete = existingPublic
      .map((item) => item.key)
      .filter((key) => {
        // Match files directly under public/ without a subfolder (e.g. public/1b700674-....png)
        const relative = key.replace(/^public\//, "");
        return !relative.includes("/") && relative.length > 0;
      });

    if (orphanKeysToDelete.length > 0) {
      console.log(`[storage-cleanup] Cleaning up ${orphanKeysToDelete.length} orphan root UUID files from public/`);
      await storageService.deleteObjects(orphanKeysToDelete);
    }
  } catch (err) {
    console.warn("[storage-cleanup] Could not list/delete orphan objects:", err);
  }

  // 1. Sync Logos from packages/storage/assets/logos -> public/logos/
  if (fs.existsSync(logosDir)) {
    console.log(`[storage-sync] Scanning logos from: ${logosDir}`);
    const logos = await syncLocalDirectoryToS3(storageService, logosDir, logosDir, "public/logos");
    totalUploaded += logos.length;
  }

  // 2. Sync Team Portraits from packages/storage/assets/team -> public/team/
  if (fs.existsSync(teamDir)) {
    console.log(`[storage-sync] Scanning team photos from: ${teamDir}`);
    const teamFiles = await syncLocalDirectoryToS3(storageService, teamDir, teamDir, "public/team");
    totalUploaded += teamFiles.length;
  }

  // 3. Sync Favicons from packages/storage/assets/favicons -> public/favicons/
  const faviconsDir = path.join(storageAssetsDir, "favicons");
  if (fs.existsSync(faviconsDir)) {
    console.log(`[storage-sync] Scanning favicons from: ${faviconsDir}`);
    const faviconFiles = await syncLocalDirectoryToS3(storageService, faviconsDir, faviconsDir, "public/favicons");
    totalUploaded += faviconFiles.length;
  }

  // 4. Sync Blogs from packages/storage/assets/blogs -> public/blogs/
  if (fs.existsSync(blogsDir)) {
    console.log(`[storage-sync] Scanning blogs from: ${blogsDir}`);
    const blogFiles = await syncLocalDirectoryToS3(storageService, blogsDir, blogsDir, "public/blogs");
    totalUploaded += blogFiles.length;
  }

  console.log(`[storage-sync] Successfully synced ${totalUploaded} total objects to bucket ${bucketName} under public/`);

  // 1. Link Team Portraits using relative canonical keys
  const doctorKey = StorageKeys.teamPhoto("dr-zubair-wani.jpg");
  const pharmacistKey = StorageKeys.teamPhoto("majd-aljeroudi.jpg");

  await db
    .update(pharmacists)
    .set({ portraitImageKey: pharmacistKey, updatedAt: new Date() })
    .where(eq(pharmacists.gphcNumber, "2231157"));

  await db
    .update(doctors)
    .set({ portraitImageKey: doctorKey, updatedAt: new Date() })
    .where(eq(doctors.gmcNumber, "7042110"));

  console.log(`[db-link] Linked Superintendent (${pharmacistKey}) & Prescriber (${doctorKey}) keys to database.`);

  // 2. Sync Markdown Blog Articles from packages/storage/assets/blogs/articles
  const articlesDir = path.join(blogsDir, "articles");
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
            metadata: JSON.stringify({
              coverImage: metadata.coverImage || "",
              author: metadata.author || "Clinical Team",
              tags: metadata.tags || [],
            }),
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
          metadata: JSON.stringify({
            coverImage: metadata.coverImage || "",
            author: metadata.author || "Clinical Team",
            tags: metadata.tags || [],
          }),
        });
        console.log(`[db-link] Created blog post: ${slug}`);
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
