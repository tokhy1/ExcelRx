import { Controller, Get, Param, Query } from "@nestjs/common";
import { CatalogService } from "./catalog.service";
import { Public } from "../common/decorators/public.decorator";

@Controller("catalog")
@Public()
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get("categories")
  async getCategories(@Query("parentId") parentId?: string) {
    return this.catalogService.getCategories(parentId || null);
  }

  @Get("categories/:slug")
  async getCategory(@Param("slug") slug: string) {
    return this.catalogService.getCategoryBySlug(slug);
  }

  @Get("treatments")
  async getTreatments(
    @Query("search") search?: string,
    @Query("category") category?: string,
  ) {
    return this.catalogService.getTreatments(search, category);
  }

  @Get("treatments/featured")
  async getFeaturedTreatments() {
    const data = await this.catalogService.getTreatments();
    return data.slice(0, 6);
  }

  @Get("treatments/:slug")
  async getTreatment(@Param("slug") slug: string) {
    return this.catalogService.getTreatmentBySlug(slug);
  }

  @Get("products")
  async getProducts(
    @Query("q") q?: string,
    @Query("category") category?: string,
    @Query("prescriptionOnly") prescriptionOnly?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("sort") sort?: string,
  ) {
    return this.catalogService.getProducts({
      q,
      category,
      prescriptionOnly: prescriptionOnly !== undefined ? prescriptionOnly === "true" : undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      sort: (sort as any) || "newest",
    });
  }

  @Get("products/featured")
  async getFeaturedProducts(@Query("limit") limit?: string) {
    const lim = limit ? parseInt(limit, 10) : 8;
    return this.catalogService.getFeaturedProducts(Math.min(lim, 50));
  }

  @Get("products/:slug")
  async getProduct(@Param("slug") slug: string) {
    return this.catalogService.getProductBySlug(slug);
  }
}
