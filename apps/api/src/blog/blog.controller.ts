import { Controller, Get, Param, Query } from "@nestjs/common";
import { BlogService } from "./blog.service";
import { Public } from "../common/decorators/public.decorator";

@Controller("cms")
@Public()
export class BlogController {
  constructor(private readonly blogService: BlogService) {}

  @Get("blog/posts")
  async getBlogPosts(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("category") category?: string,
    @Query("tag") tag?: string,
  ) {
    return this.blogService.getBlogPosts(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      category,
      tag,
    );
  }

  @Get("blog/posts/:slug")
  async getBlogPost(@Param("slug") slug: string) {
    return this.blogService.getBlogPostBySlug(slug);
  }

  @Get("blog/categories")
  async getBlogCategories() {
    return this.blogService.getBlogCategories();
  }
}
