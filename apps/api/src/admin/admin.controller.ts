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
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { Response } from "express";
import { AdminService } from "./admin.service";
import {
  Permissions,
  PermissionsAny,
} from "../common/decorators/permissions.decorator";
import { RequireAuthOnly } from "../common/decorators/permissions.decorator";
import { CurrentUser, JwtPayload } from "../common/decorators/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import * as adminDto from "./dto/admin.dto";
import { SkipThrottle } from "@nestjs/throttler";

@Controller("admin")
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ─── Dashboard / system health ─────────────────────────────────────────────

  @Get("badges")
  @Permissions("system:read")
  async getBadges() {
    return this.adminService.getBadges();
  }

  @Get("stats/dashboard")
  @Permissions("system:read")
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get("health")
  @Permissions("system:read")
  getHealth() {
    return this.adminService.getHealth();
  }

  // ─── Users management ──────────────────────────────────────────────────────

  @Get("users")
  @Permissions("users:read")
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
  @Permissions("users:read")
  getUserById(@Param("id") id: string) {
    return this.adminService.getUserById(id);
  }

  @Post("users")
  @Permissions("users:manage")
  createUser(
    @Body(new ZodValidationPipe(adminDto.CreateUserSchema)) dto: adminDto.CreateUserDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createUser(dto, currentUser);
  }

  @Patch("users/:id")
  @Permissions("users:manage")
  updateUser(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateUserSchema)) dto: adminDto.UpdateUserDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateUser(id, dto, currentUser);
  }

  @Post("users/:id/impersonate")
  @Permissions("users:impersonate")
  @SkipThrottle()
  async impersonateUser(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.adminService.impersonateUser(id, currentUser);
    const isProd = process.env.NODE_ENV === "production";
    const sameSite = (process.env.COOKIE_SAME_SITE as "strict" | "lax" | "none") || "lax";
    const domain = process.env.COOKIE_DOMAIN || undefined;
    res.cookie("refresh_token", result.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite,
      path: "/",
      ...(domain ? { domain } : {}),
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
    const isProd = process.env.NODE_ENV === "production";
    const sameSite = (process.env.COOKIE_SAME_SITE as "strict" | "lax" | "none") || "lax";
    const domain = process.env.COOKIE_DOMAIN || undefined;
    res.cookie("refresh_token", result.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite,
      path: "/",
      ...(domain ? { domain } : {}),
    });
    return { accessToken: result.accessToken };
  }

  /**
   * POST /admin/users/:id/reset-password
   * SuperAdmin-only: forces a password reset for the target user, bumps tokenVersion
   * (invalidating all their sessions), and sends a reset email.
   */
  @Post("users/:id/reset-password")
  @Permissions("users:manage")
  @HttpCode(HttpStatus.OK)
  resetUserPassword(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.adminResetPassword(id, currentUser);
  }

  // ─── Orders ────────────────────────────────────────────────────────────────

  @Get("orders")
  @Permissions("orders:read")
  listOrders(
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("userId") userId?: string,
    @Query("dateFrom") dateFrom?: string,
    @Query("dateTo") dateTo?: string,
    @Query("sortBy") sortBy?: string,
    @Query("sortOrder") sortOrder?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.adminService.listOrders({
      search,
      status,
      userId,
      dateFrom,
      dateTo,
      sortBy,
      sortOrder,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Get("orders/export")
  @Permissions("orders:export")
  async exportOrders(
    @Res() res: Response,
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("dateFrom") dateFrom?: string,
    @Query("dateTo") dateTo?: string,
  ) {
    const csv = await this.adminService.exportOrdersCsv({ search, status, dateFrom, dateTo });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=orders.csv");
    res.send(csv);
  }

  @Get("orders/:id")
  @Permissions("orders:read")
  getOrderDetail(@Param("id") id: string) {
    return this.adminService.getOrderDetail(id);
  }

  // ─── Consultations ─────────────────────────────────────────────────────────

  @Get("consultations")
  @Permissions("consultations:read")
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

  @Get("consultations/:id")
  @Permissions("consultations:read")
  getConsultationDetail(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.adminService.getConsultationDetail(id, user);
  }

  // ─── Products ──────────────────────────────────────────────────────────────

  @Get("products")
  @Permissions("products:read")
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
  @Permissions("products:read")
  getProduct(@Param("id") id: string) {
    return this.adminService.getProductById(id);
  }

  @Post("products")
  @Permissions("products:manage")
  createProduct(
    @Body(new ZodValidationPipe(adminDto.CreateProductSchema)) dto: adminDto.CreateProductDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createProduct(dto, currentUser);
  }

  @Patch("products/:id")
  @Permissions("products:manage")
  updateProduct(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateProductSchema)) dto: adminDto.UpdateProductDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateProduct(id, dto, currentUser);
  }

  @Delete("products/:id")
  @Permissions("products:manage")
  deleteProduct(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteProduct(id, currentUser);
  }

  @Post("products/:id/variants")
  @Permissions("products:manage")
  createVariant(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.CreateVariantSchema)) dto: adminDto.CreateVariantDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createVariant(id, dto, currentUser);
  }

  @Patch("variants/:id")
  @Permissions("products:manage")
  updateVariant(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateVariantSchema)) dto: adminDto.UpdateVariantDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateVariant(id, dto, currentUser);
  }

  @Delete("variants/:id")
  @Permissions("products:manage")
  deleteVariant(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteVariant(id, currentUser);
  }

  // ─── Categories ────────────────────────────────────────────────────────────

  @Get("categories")
  @Permissions("categories:read")
  listCategories() {
    return this.adminService.listCategories();
  }

  @Post("categories")
  @Permissions("categories:manage")
  createCategory(
    @Body(new ZodValidationPipe(adminDto.CreateCategorySchema)) dto: adminDto.CreateCategoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createCategory(dto, currentUser);
  }

  @Patch("categories/:id")
  @Permissions("categories:manage")
  updateCategory(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateCategorySchema)) dto: adminDto.UpdateCategoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateCategory(id, dto, currentUser);
  }

  @Delete("categories/:id")
  @Permissions("categories:manage")
  deleteCategory(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteCategory(id, currentUser);
  }

  // ─── Treatments ────────────────────────────────────────────────────────────

  @Get("treatments")
  @Permissions("treatments:read")
  listTreatments() {
    return this.adminService.listTreatments();
  }

  @Post("treatments")
  @Permissions("treatments:manage")
  createTreatment(
    @Body(new ZodValidationPipe(adminDto.CreateTreatmentSchema)) dto: adminDto.CreateTreatmentDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createTreatment(dto, currentUser);
  }

  @Patch("treatments/:id")
  @Permissions("treatments:manage")
  updateTreatment(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateTreatmentSchema)) dto: adminDto.UpdateTreatmentDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateTreatment(id, dto, currentUser);
  }

  @Delete("treatments/:id")
  @Permissions("treatments:manage")
  deleteTreatment(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteTreatment(id, currentUser);
  }

  // ─── Inventory ─────────────────────────────────────────────────────────────

  @Get("inventory")
  @Permissions("inventory:read")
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
  @Permissions("inventory:manage")
  updateInventory(
    @Param("variantId") variantId: string,
    @Body(new ZodValidationPipe(adminDto.UpdateInventorySchema)) dto: adminDto.UpdateInventoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateInventory(variantId, dto, currentUser);
  }

  @Get("inventory/:variantId/history")
  @Permissions("inventory:read")
  getInventoryHistory(@Param("variantId") variantId: string) {
    return this.adminService.getInventoryHistory(variantId);
  }

  // ─── Audit logs ────────────────────────────────────────────────────────────

  @Get("audit-logs")
  @Permissions("audit:read")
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

  // ─── Feature flags ─────────────────────────────────────────────────────────

  @Get("feature-flags")
  @Permissions("feature_flags:read")
  listFeatureFlags() {
    return this.adminService.listFeatureFlags();
  }

  @Post("feature-flags")
  @Permissions("feature_flags:manage")
  createFeatureFlag(
    @Body(new ZodValidationPipe(adminDto.CreateFeatureFlagSchema)) dto: adminDto.CreateFeatureFlagDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createFeatureFlag(dto, currentUser);
  }

  @Patch("feature-flags/:id")
  @Permissions("feature_flags:manage")
  updateFeatureFlag(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateFeatureFlagSchema)) dto: adminDto.UpdateFeatureFlagDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateFeatureFlag(id, dto, currentUser);
  }

  @Delete("feature-flags/:id")
  @Permissions("feature_flags:manage")
  deleteFeatureFlag(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteFeatureFlag(id, currentUser);
  }

  // ─── Waitlist ──────────────────────────────────────────────────────────────

  @Get("waitlist")
  @Permissions("waitlist:read")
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
  @Permissions("waitlist:export")
  async exportWaitlist(@Res() res: Response) {
    const csv = await this.adminService.exportWaitlistCsv();
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=waitlist.csv");
    res.send(csv);
  }

  // ─── Support tickets ───────────────────────────────────────────────────────

  @Get("support-tickets")
  @Permissions("support:read")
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
  @Permissions("support:read")
  getSupportTicket(@Param("id") id: string) {
    return this.adminService.getSupportTicket(id);
  }

  @Patch("support-tickets/:id")
  @Permissions("support:manage")
  updateSupportTicket(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateSupportTicketSchema)) dto: adminDto.UpdateSupportTicketDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateSupportTicket(id, dto, currentUser);
  }

  @Post("support-tickets/:id/replies")
  @Permissions("support:manage")
  async addTicketReply(
    @Param("id") id: string,
    @Body() body: { message: string },
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.addTicketReply(id, currentUser.sub, body.message);
  }

  // ─── Settings ──────────────────────────────────────────────────────────────

  @Get("settings")
  @Permissions("settings:read")
  getSettings() {
    return this.adminService.getSettings();
  }

  @Patch("settings/:key")
  @Permissions("settings:update")
  updateSetting(
    @Param("key") key: string,
    @Body(new ZodValidationPipe(adminDto.UpdateSettingSchema)) dto: adminDto.UpdateSettingDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.upsertSetting(key, dto.value, currentUser);
  }

  // ─── CMS / Blog ────────────────────────────────────────────────────────────

  @Get("blog/posts")
  @Permissions("cms:read")
  listBlogPosts(
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
    @Query("status") status?: string,
  ) {
    return this.adminService.listBlogPosts({
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
      status,
    });
  }

  @Get("blog/posts/:id")
  @Permissions("cms:read")
  getBlogPost(@Param("id") id: string) {
    return this.adminService.getBlogPost(id);
  }

  @Post("blog/posts")
  @Permissions("cms:manage")
  createBlogPost(
    @Body(new ZodValidationPipe(adminDto.CreateBlogPostSchema)) dto: adminDto.CreateBlogPostDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createBlogPost(dto, currentUser);
  }

  @Patch("blog/posts/:id")
  @Permissions("cms:manage")
  updateBlogPost(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateBlogPostSchema)) dto: adminDto.UpdateBlogPostDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateBlogPost(id, dto, currentUser);
  }

  @Delete("blog/posts/:id")
  @Permissions("cms:manage")
  deleteBlogPost(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteBlogPost(id, currentUser);
  }

  @Get("blog/categories")
  @Permissions("cms:read")
  listBlogCategories() {
    return this.adminService.listBlogCategories();
  }

  @Post("blog/categories")
  @Permissions("cms:manage")
  createBlogCategory(
    @Body(new ZodValidationPipe(adminDto.CreateBlogCategorySchema)) dto: adminDto.CreateBlogCategoryDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createBlogCategory(dto, currentUser);
  }

  // ─── Questionnaires ────────────────────────────────────────────────────────

  @Get("questionnaires")
  @Permissions("consultations:read")
  listQuestionnaires() {
    return this.adminService.listQuestionnaires();
  }

  @Get("questionnaires/:id")
  @Permissions("consultations:read")
  getQuestionnaire(@Param("id") id: string) {
    return this.adminService.getQuestionnaire(id);
  }

  @Post("questionnaires")
  @Permissions("cms:manage")
  createQuestionnaire(
    @Body(new ZodValidationPipe(adminDto.CreateQuestionnaireSchema)) dto: adminDto.CreateQuestionnaireDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createQuestionnaire(dto, currentUser);
  }

  @Patch("questionnaires/:id")
  @Permissions("cms:manage")
  updateQuestionnaire(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateQuestionnaireSchema)) dto: adminDto.UpdateQuestionnaireDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateQuestionnaire(id, dto, currentUser);
  }

  @Delete("questionnaires/:id")
  @Permissions("cms:manage")
  deleteQuestionnaire(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteQuestionnaire(id, currentUser);
  }

  @Post("questionnaires/:templateId/questions")
  @Permissions("cms:manage")
  createQuestion(
    @Param("templateId") templateId: string,
    @Body(new ZodValidationPipe(adminDto.CreateQuestionSchema)) dto: adminDto.CreateQuestionDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.createQuestion(templateId, dto, currentUser);
  }

  @Patch("questions/:id")
  @Permissions("cms:manage")
  updateQuestion(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.UpdateQuestionSchema)) dto: adminDto.UpdateQuestionDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateQuestion(id, dto, currentUser);
  }

  @Delete("questions/:id")
  @Permissions("cms:manage")
  deleteQuestion(
    @Param("id") id: string,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.deleteQuestion(id, currentUser);
  }
}
