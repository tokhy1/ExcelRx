import { Injectable, NotFoundException } from "@nestjs/common";
import { db } from "@excelrx/database";
import {
  cmsPages,
  cmsBlocks,
  cmsMenus,
  cmsMenuItems,
  cmsMedia,
  cmsVersions,
  seoMetadata,
  blogPosts,
  blogCategories,
  blogTags,
  blogPostTags,
} from "@excelrx/database";
import { eq, and, asc, desc, isNull, count } from "drizzle-orm";
import { StorageService } from "../storage/storage.service";

@Injectable()
export class CmsService {
  constructor(private readonly storage: StorageService) {}

  async getPageBySlug(slug: string) {
    const [page] = await db
      .select()
      .from(cmsPages)
      .where(and(eq(cmsPages.slug, slug), eq(cmsPages.status, "published"), isNull(cmsPages.deletedAt)))
      .limit(1);
    if (!page) throw new NotFoundException("Page not found");

    const blocks = await db
      .select()
      .from(cmsBlocks)
      .where(eq(cmsBlocks.pageId, page.id))
      .orderBy(asc(cmsBlocks.orderIndex));

    const [seo] = await db
      .select()
      .from(seoMetadata)
      .where(and(eq(seoMetadata.entityType, "cms_page"), eq(seoMetadata.entityId, page.id)))
      .limit(1);

    return { ...page, blocks, seo: seo || null };
  }

  async getPublishedPages() {
    return db
      .select({
        id: cmsPages.id,
        title: cmsPages.title,
        slug: cmsPages.slug,
        publishedAt: cmsPages.publishedAt,
      })
      .from(cmsPages)
      .where(and(eq(cmsPages.status, "published"), isNull(cmsPages.deletedAt)))
      .orderBy(desc(cmsPages.publishedAt));
  }

  async getMenu(identifier: string) {
    const [menu] = await db
      .select()
      .from(cmsMenus)
      .where(eq(cmsMenus.identifier, identifier))
      .limit(1);
    if (!menu) throw new NotFoundException("Menu not found");

    const items = await db
      .select()
      .from(cmsMenuItems)
      .where(eq(cmsMenuItems.menuId, menu.id))
      .orderBy(asc(cmsMenuItems.orderIndex));

    return { ...menu, items };
  }

  async getBlogPosts(
    page: number = 1,
    limit: number = 10,
    categorySlug?: string,
    tagSlug?: string,
  ) {
    const conditions: any[] = [
      eq(blogPosts.status, "published"),
      isNull(blogPosts.deletedAt),
    ];

    const baseQuery = db
      .select({
        id: blogPosts.id,
        title: blogPosts.title,
        slug: blogPosts.slug,
        excerpt: blogPosts.excerpt,
        publishedAt: blogPosts.publishedAt,
        readingTimeMinutes: blogPosts.readingTimeMinutes,
        category: { name: blogCategories.name, slug: blogCategories.slug },
      })
      .from(blogPosts)
      .leftJoin(blogCategories, eq(blogPosts.categoryId as any, blogCategories.id));

    if (categorySlug) {
      conditions.push(eq(blogCategories.slug, categorySlug));
    }

    if (tagSlug) {
      return baseQuery
        .innerJoin(blogPostTags, eq(blogPosts.id, blogPostTags.postId))
        .innerJoin(blogTags, eq(blogPostTags.tagId, blogTags.id))
        .where(and(...conditions, eq(blogTags.slug, tagSlug)))
        .orderBy(desc(blogPosts.publishedAt))
        .limit(limit)
        .offset((page - 1) * limit);
    }

    return baseQuery
      .where(and(...conditions))
      .orderBy(desc(blogPosts.publishedAt))
      .limit(limit)
      .offset((page - 1) * limit);
  }

  async getBlogPostBySlug(slug: string) {
    const [post] = await db
      .select()
      .from(blogPosts)
      .where(and(eq(blogPosts.slug, slug), eq(blogPosts.status, "published"), isNull(blogPosts.deletedAt)))
      .limit(1);
    if (!post) throw new NotFoundException("Blog post not found");

    const tags = await db
      .select({ id: blogTags.id, name: blogTags.name, slug: blogTags.slug })
      .from(blogPostTags)
      .innerJoin(blogTags, eq(blogPostTags.tagId, blogTags.id))
      .where(eq(blogPostTags.postId, post.id));

    const [seo] = await db
      .select()
      .from(seoMetadata)
      .where(and(eq(seoMetadata.entityType, "blog_post"), eq(seoMetadata.entityId, post.id)))
      .limit(1);

    return { ...post, tags, seo: seo || null };
  }

  async getBlogCategories() {
    return db.select().from(blogCategories).orderBy(asc(blogCategories.name));
  }

  async uploadMedia(
    buffer: Buffer,
    originalname: string,
    mimeType: string,
  ) {
    const { url } = await this.storage.uploadFile(buffer, originalname, mimeType, "cms");

    const [media] = await db
      .insert(cmsMedia)
      .values({
        filename: originalname,
        url,
        mimeType,
        sizeBytes: buffer.length,
      })
      .returning();

    return media!;
  }
}
