import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Res,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { Response } from "express";
import { AdminService } from "./admin.service";
import { Roles } from "../common/decorators/permissions.decorator";
import { RequireAuthOnly } from "../common/decorators/permissions.decorator";
import { CurrentUser, JwtPayload } from "../common/decorators/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import * as adminDto from "./dto/admin.dto";
import { SkipThrottle } from "@nestjs/throttler";

@Controller("admin")
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get("badges")
  @Roles("SuperAdmin", "Admin")
  async getBadges() {
    return this.adminService.getBadges();
  }

  @Get("stats/dashboard")
  @Roles("SuperAdmin", "Admin")
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get("users")
  @Roles("SuperAdmin", "Admin")
  listUsers(
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("role") role?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.adminService.listUsers({
      search,
      status,
      role,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Get("users/:id")
  @Roles("SuperAdmin", "Admin")
  getUserById(@Param("id") id: string) {
    return this.adminService.getUserById(id);
  }

  @Post("users/:id/impersonate")
  @Roles("SuperAdmin")
  @SkipThrottle()
  async impersonateUser(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.adminService.impersonateUser(id, currentUser);
    res.cookie("refresh_token", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    return { accessToken: result.accessToken };
  }

  @Post("users/:id/stop-impersonation")
  @RequireAuthOnly()
  @SkipThrottle()
  async stopImpersonation(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.adminService.stopImpersonation(id, currentUser);
    res.cookie("refresh_token", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    return { accessToken: result.accessToken };
  }

  @Patch("users/:id")
  @Roles("SuperAdmin", "Admin")
  updateUser(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateUserSchema)) dto: adminDto.UpdateUserDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateUser(id, dto, currentUser);
  }

  @Post("users")
  @Roles("SuperAdmin", "Admin")
  createUser(
    @Body(new ZodValidationPipe(adminDto.CreateUserSchema)) dto: adminDto.CreateUserDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createUser(dto, currentUser);
  }

  @Get("orders")
  @Roles("SuperAdmin", "Admin", "Pharmacist", "Doctor")
  listOrders(
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.adminService.listOrders({
      search,
      status,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Get("orders/:id")
  @Roles("SuperAdmin", "Admin", "Pharmacist", "Doctor")
  getOrderDetail(@Param("id") id: string) {
    return this.adminService.getOrderDetail(id);
  }

  @Get("consultations")
  @Roles("SuperAdmin", "Admin", "Doctor")
  listConsultations(
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.adminService.listConsultations({
      search,
      status,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Get("products")
  @Roles("SuperAdmin", "Admin")
  listProducts(
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.adminService.listProducts({
      search,
      status,
      limit: Math.min(parseInt(limit || "20"), 100),
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Get("products/:id")
  @Roles("SuperAdmin", "Admin")
  getProduct(@Param("id") id: string) {
    return this.adminService.getProductById(id);
  }

  @Post("products")
  @Roles("SuperAdmin", "Admin")
  createProduct(
    @Body(new ZodValidationPipe(adminDto.CreateProductSchema)) dto: adminDto.CreateProductDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createProduct(dto, currentUser);
  }

  @Patch("products/:id")
  @Roles("SuperAdmin", "Admin")
  updateProduct(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateProductSchema)) dto: adminDto.UpdateProductDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateProduct(id, dto, currentUser);
  }

  @Delete("products/:id")
  @Roles("SuperAdmin", "Admin")
  deleteProduct(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteProduct(id, currentUser);
  }

  @Post("products/:id/variants")
  @Roles("SuperAdmin", "Admin")
  createVariant(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.CreateVariantSchema)) dto: adminDto.CreateVariantDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createVariant(id, dto, currentUser);
  }

  @Patch("variants/:id")
  @Roles("SuperAdmin", "Admin")
  updateVariant(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateVariantSchema)) dto: adminDto.UpdateVariantDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateVariant(id, dto, currentUser);
  }

  @Delete("variants/:id")
  @Roles("SuperAdmin", "Admin")
  deleteVariant(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteVariant(id, currentUser);
  }

  @Get("categories")
  @Roles("SuperAdmin", "Admin")
  listCategories() {
    return this.adminService.listCategories();
  }

  @Post("categories")
  @Roles("SuperAdmin", "Admin")
  createCategory(
    @Body(new ZodValidationPipe(adminDto.CreateCategorySchema)) dto: adminDto.CreateCategoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createCategory(dto, currentUser);
  }

  @Patch("categories/:id")
  @Roles("SuperAdmin", "Admin")
  updateCategory(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateCategorySchema)) dto: adminDto.UpdateCategoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateCategory(id, dto, currentUser);
  }

  @Delete("categories/:id")
  @Roles("SuperAdmin", "Admin")
  deleteCategory(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteCategory(id, currentUser);
  }

  @Get("treatments")
  @Roles("SuperAdmin", "Admin")
  listTreatments() {
    return this.adminService.listTreatments();
  }

  @Post("treatments")
  @Roles("SuperAdmin", "Admin")
  createTreatment(
    @Body(new ZodValidationPipe(adminDto.CreateTreatmentSchema)) dto: adminDto.CreateTreatmentDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createTreatment(dto, currentUser);
  }

  @Patch("treatments/:id")
  @Roles("SuperAdmin", "Admin")
  updateTreatment(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateTreatmentSchema)) dto: adminDto.UpdateTreatmentDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateTreatment(id, dto, currentUser);
  }

  @Delete("treatments/:id")
  @Roles("SuperAdmin", "Admin")
  deleteTreatment(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteTreatment(id, currentUser);
  }

  @Get("coupons")
  @Roles("SuperAdmin", "Admin")
  listCoupons(
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.adminService.listCoupons({
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Post("coupons")
  @Roles("SuperAdmin", "Admin")
  createCoupon(
    @Body(new ZodValidationPipe(adminDto.CreateCouponSchema)) dto: adminDto.CreateCouponDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createCoupon(dto, currentUser);
  }

  @Patch("coupons/:id")
  @Roles("SuperAdmin", "Admin")
  updateCoupon(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateCouponSchema)) dto: adminDto.UpdateCouponDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateCoupon(id, dto, currentUser);
  }

  @Delete("coupons/:id")
  @Roles("SuperAdmin", "Admin")
  deleteCoupon(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteCoupon(id, currentUser);
  }

  @Get("inventory")
  @Roles("SuperAdmin", "Admin", "Pharmacist")
  listInventory(
    @Query("search") search?: string,
    @Query("stockStatus") stockStatus?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.adminService.listInventory({
      search,
      stockStatus,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Patch("inventory/:variantId")
  @Roles("SuperAdmin", "Admin", "Pharmacist")
  updateInventory(
    @Param("variantId") variantId: string,
    @Body(new ZodValidationPipe(adminDto.UpdateInventorySchema)) dto: adminDto.UpdateInventoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateInventory(variantId, dto, currentUser);
  }

  @Get("audit-logs")
  @Roles("SuperAdmin", "Admin")
  listAuditLogs(
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
    @Query("search") search?: string,
  ) {
    return this.adminService.listAuditLogs({
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
      search,
    });
  }

  @Get("feature-flags")
  @Roles("SuperAdmin", "Admin")
  listFeatureFlags() {
    return this.adminService.listFeatureFlags();
  }

  @Patch("feature-flags/:id")
  @Roles("SuperAdmin")
  updateFeatureFlag(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateFeatureFlagSchema)) dto: adminDto.UpdateFeatureFlagDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateFeatureFlag(id, dto, currentUser);
  }

  @Get("waitlist")
  @Roles("SuperAdmin", "Admin")
  listWaitlist(
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
    @Query("status") status?: string,
  ) {
    return this.adminService.listWaitlist({
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
      status,
    });
  }

  @Get("waitlist/export")
  @Roles("SuperAdmin", "Admin")
  async exportWaitlist(@Res() res: Response) {
    const csv = await this.adminService.exportWaitlistCsv();
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=waitlist.csv");
    res.send(csv);
  }

  @Get("support-tickets")
  @Roles("SuperAdmin", "Admin", "Support")
  listSupportTickets(
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
    @Query("status") status?: string,
    @Query("priority") priority?: string,
  ) {
    return this.adminService.listSupportTickets({
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
      status,
      priority,
    });
  }

  @Get("support-tickets/:id")
  @Roles("SuperAdmin", "Admin", "Support")
  getSupportTicket(@Param("id") id: string) {
    return this.adminService.getSupportTicket(id);
  }

  @Patch("support-tickets/:id")
  @Roles("SuperAdmin", "Admin", "Support")
  updateSupportTicket(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateSupportTicketSchema)) dto: adminDto.UpdateSupportTicketDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateSupportTicket(id, dto, currentUser);
  }

  @Post("support-tickets/:id/replies")
  @Roles("SuperAdmin", "Admin", "Support")
  async addTicketReply(
    @Param("id") id: string,
    @Body() body: { message: string },
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.addTicketReply(id, currentUser.sub, body.message);
  }

  @Get("settings")
  @Roles("SuperAdmin", "Admin")
  getSettings() {
    return this.adminService.getSettings();
  }

  @Patch("settings/:key")
  @Roles("SuperAdmin")
  updateSetting(
    @Param("key") key: string,
    @Body(new ZodValidationPipe(adminDto.UpdateSettingSchema)) dto: adminDto.UpdateSettingDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.upsertSetting(key, dto.value, currentUser);
  }

  @Get("reviews")
  @Roles("SuperAdmin", "Admin")
  listReviews(
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
    @Query("status") status?: string,
  ) {
    return this.adminService.listReviews({
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
      status,
    });
  }

  @Patch("reviews/:id")
  @Roles("SuperAdmin", "Admin")
  moderateReview(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.ModerateReviewSchema)) dto: adminDto.ModerateReviewDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.moderateReview(id, dto, currentUser);
  }

  @Patch("reviews/:id/status")
  @Roles("SuperAdmin", "Admin")
  moderateReviewStatus(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.ModerateReviewSchema)) dto: adminDto.ModerateReviewDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.moderateReview(id, dto, currentUser);
  }

  @Get("health")
  @Roles("SuperAdmin", "Admin")
  getHealth() {
    return this.adminService.getHealth();
  }

  @Get("cms/pages")
  @Roles("SuperAdmin", "Admin")
  listCmsPages(@Query("limit") limit?: string, @Query("offset") offset?: string) {
    return this.adminService.listCmsPages({ limit: limit ? parseInt(limit) : undefined, offset: offset ? parseInt(offset) : undefined });
  }

  @Get("cms/pages/:id")
  @Roles("SuperAdmin", "Admin")
  getCmsPage(@Param("id") id: string) {
    return this.adminService.getCmsPage(id);
  }

  @Post("cms/pages")
  @Roles("SuperAdmin", "Admin")
  createCmsPage(
    @Body(new ZodValidationPipe(adminDto.CreateCmsPageSchema)) dto: adminDto.CreateCmsPageDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createCmsPage(dto, currentUser);
  }

  @Patch("cms/pages/:id")
  @Roles("SuperAdmin", "Admin")
  updateCmsPage(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateCmsPageSchema)) dto: adminDto.UpdateCmsPageDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateCmsPage(id, dto, currentUser);
  }

  @Delete("cms/pages/:id")
  @Roles("SuperAdmin", "Admin")
  deleteCmsPage(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteCmsPage(id, currentUser);
  }

  @Post("cms/pages/:id/blocks")
  @Roles("SuperAdmin", "Admin")
  createBlock(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.CreateBlockSchema)) dto: adminDto.CreateBlockDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createBlock(id, dto, currentUser);
  }

  @Patch("cms/blocks/:id")
  @Roles("SuperAdmin", "Admin")
  updateBlock(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateBlockSchema)) dto: adminDto.UpdateBlockDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateBlock(id, dto, currentUser);
  }

  @Delete("cms/blocks/:id")
  @Roles("SuperAdmin", "Admin")
  deleteBlock(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteBlock(id, currentUser);
  }

  @Get("cms/menus")
  @Roles("SuperAdmin", "Admin")
  listCmsMenus() {
    return this.adminService.listCmsMenus();
  }

  @Post("cms/menus")
  @Roles("SuperAdmin", "Admin")
  createMenu(
    @Body(new ZodValidationPipe(adminDto.CreateMenuSchema)) dto: adminDto.CreateMenuDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createMenu(dto, currentUser);
  }

  @Patch("cms/menus/:id")
  @Roles("SuperAdmin", "Admin")
  updateMenu(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateMenuSchema)) dto: adminDto.UpdateMenuDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateMenu(id, dto, currentUser);
  }

  @Delete("cms/menus/:id")
  @Roles("SuperAdmin", "Admin")
  deleteMenu(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteMenu(id, currentUser);
  }

  @Post("cms/menus/:id/items")
  @Roles("SuperAdmin", "Admin")
  createMenuItem(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.CreateMenuItemSchema)) dto: adminDto.CreateMenuItemDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createMenuItem(id, dto, currentUser);
  }

  @Patch("cms/menus/items/:id")
  @Roles("SuperAdmin", "Admin")
  updateMenuItem(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateMenuItemSchema)) dto: adminDto.UpdateMenuItemDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateMenuItem(id, dto, currentUser);
  }

  @Delete("cms/menus/items/:id")
  @Roles("SuperAdmin", "Admin")
  deleteMenuItem(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteMenuItem(id, currentUser);
  }

  @Get("blog/posts")
  @Roles("SuperAdmin", "Admin")
  listBlogPosts(@Query("limit") limit?: string, @Query("offset") offset?: string, @Query("status") status?: string) {
    return this.adminService.listBlogPosts({ limit: limit ? parseInt(limit) : undefined, offset: offset ? parseInt(offset) : undefined, status });
  }

  @Get("blog/posts/:id")
  @Roles("SuperAdmin", "Admin")
  getBlogPost(@Param("id") id: string) {
    return this.adminService.getBlogPost(id);
  }

  @Post("blog/posts")
  @Roles("SuperAdmin", "Admin")
  createBlogPost(
    @Body(new ZodValidationPipe(adminDto.CreateBlogPostSchema)) dto: adminDto.CreateBlogPostDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createBlogPost(dto, currentUser);
  }

  @Patch("blog/posts/:id")
  @Roles("SuperAdmin", "Admin")
  updateBlogPost(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateBlogPostSchema)) dto: adminDto.UpdateBlogPostDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateBlogPost(id, dto, currentUser);
  }

  @Delete("blog/posts/:id")
  @Roles("SuperAdmin", "Admin")
  deleteBlogPost(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteBlogPost(id, currentUser);
  }

  @Get("blog/categories")
  @Roles("SuperAdmin", "Admin")
  listBlogCategories() {
    return this.adminService.listBlogCategories();
  }

  @Post("blog/categories")
  @Roles("SuperAdmin", "Admin")
  createBlogCategory(
    @Body(new ZodValidationPipe(adminDto.CreateBlogCategorySchema)) dto: adminDto.CreateBlogCategoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createBlogCategory(dto, currentUser);
  }

  @Get("questionnaires")
  @Roles("SuperAdmin", "Admin", "Doctor")
  listQuestionnaires() {
    return this.adminService.listQuestionnaires();
  }

  @Get("questionnaires/:id")
  @Roles("SuperAdmin", "Admin", "Doctor")
  getQuestionnaire(@Param("id") id: string) {
    return this.adminService.getQuestionnaire(id);
  }

  @Post("questionnaires")
  @Roles("SuperAdmin", "Admin")
  createQuestionnaire(
    @Body(new ZodValidationPipe(adminDto.CreateQuestionnaireSchema)) dto: adminDto.CreateQuestionnaireDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createQuestionnaire(dto, currentUser);
  }

  @Patch("questionnaires/:id")
  @Roles("SuperAdmin", "Admin")
  updateQuestionnaire(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateQuestionnaireSchema)) dto: adminDto.UpdateQuestionnaireDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateQuestionnaire(id, dto, currentUser);
  }

  @Delete("questionnaires/:id")
  @Roles("SuperAdmin", "Admin")
  deleteQuestionnaire(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteQuestionnaire(id, currentUser);
  }

  @Post("questionnaires/:templateId/questions")
  @Roles("SuperAdmin", "Admin")
  createQuestion(
    @Param("templateId") templateId: string,
    @Body(new ZodValidationPipe(adminDto.CreateQuestionSchema)) dto: adminDto.CreateQuestionDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createQuestion(templateId, dto, currentUser);
  }

  @Patch("questions/:id")
  @Roles("SuperAdmin", "Admin")
  updateQuestion(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateQuestionSchema)) dto: adminDto.UpdateQuestionDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateQuestion(id, dto, currentUser);
  }

  @Delete("questions/:id")
  @Roles("SuperAdmin", "Admin")
  deleteQuestion(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteQuestion(id, currentUser);
  }
}
