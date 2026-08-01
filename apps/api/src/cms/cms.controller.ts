import { Controller, Get, Param, Query } from "@nestjs/common";
import { CmsService } from "./cms.service";
import { Public } from "../common/decorators/public.decorator";

@Controller("cms")
@Public()
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  @Get("pages/:slug")
  async getPage(@Param("slug") slug: string) {
    return this.cmsService.getPageBySlug(slug);
  }

  @Get("pages")
  async getPages() {
    return this.cmsService.getPublishedPages();
  }

  @Get("menus/:identifier")
  async getMenu(@Param("identifier") identifier: string) {
    return this.cmsService.getMenu(identifier);
  }

  @Get("blog/posts")
  async getBlogPosts(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("category") category?: string,
    @Query("tag") tag?: string,
  ) {
    return this.cmsService.getBlogPosts(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      category,
      tag,
    );
  }

  @Get("blog/posts/:slug")
  async getBlogPost(@Param("slug") slug: string) {
    return this.cmsService.getBlogPostBySlug(slug);
  }

  @Get("blog/categories")
  async getBlogCategories() {
    return this.cmsService.getBlogCategories();
  }
}
