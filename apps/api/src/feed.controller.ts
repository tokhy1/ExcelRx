import { Controller, Get, Header } from "@nestjs/common";
import { Public } from "./common/decorators/public.decorator";
import { db } from "@excelrx/database";
import { blogPosts } from "@excelrx/database";
import { desc, eq } from "drizzle-orm";

@Controller()
export class FeedController {
  @Public()
  @Get("feed.xml")
  @Header("Content-Type", "application/rss+xml; charset=utf-8")
  async feed() {
    let posts: {
      title: string;
      slug: string;
      excerpt: string | null;
      publishedAt: Date | null;
    }[] = [];
    try {
      posts = await db
        .select({
          title: blogPosts.title,
          slug: blogPosts.slug,
          excerpt: blogPosts.excerpt,
          publishedAt: blogPosts.publishedAt,
        })
        .from(blogPosts)
        .where(eq(blogPosts.status, "published"))
        .orderBy(desc(blogPosts.publishedAt))
        .limit(20);
    } catch {
      // Degrade gracefully: an RSS feed should never 500 if the DB is briefly unavailable.
      posts = [];
    }

    const base = process.env.FRONTEND_URL ?? "http://localhost:8080";

    const items = posts
      .map((p) => {
        const link = `${base}/blog/${p.slug}`;
        const pubDate = p.publishedAt
          ? new Date(p.publishedAt).toUTCString()
          : new Date().toUTCString();
        return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid>${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(p.excerpt ?? "")}</description>
    </item>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Excel Rx Health Blog</title>
    <link>${escapeXml(base)}/blog</link>
    <description>Clinical health guidance from the Excel Rx pharmacy team.</description>
    <language>en-gb</language>
    <atom:link href="${escapeXml(base)}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
