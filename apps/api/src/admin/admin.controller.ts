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
  UsePipes,
} from "@nestjs/common";
import { Response } from "express";
import { AdminService } from "./admin.service";
import { Roles } from "../common/decorators/permissions.decorator";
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
  ) {
    return this.adminService.createProduct(dto);
  }

  @Patch("products/:id")
  @Roles("SuperAdmin", "Admin")
  updateProduct(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateProduct(id, dto);
  }

  @Delete("products/:id")
  @Roles("SuperAdmin", "Admin")
  deleteProduct(@Param("id") id: string) {
    return this.adminService.deleteProduct(id);
  }

  @Post("products/:id/variants")
  @Roles("SuperAdmin", "Admin")
  createVariant(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.createVariant(id, dto);
  }

  @Patch("variants/:id")
  @Roles("SuperAdmin", "Admin")
  updateVariant(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateVariant(id, dto);
  }

  @Delete("variants/:id")
  @Roles("SuperAdmin", "Admin")
  deleteVariant(@Param("id") id: string) {
    return this.adminService.deleteVariant(id);
  }

  @Get("categories")
  @Roles("SuperAdmin", "Admin")
  listCategories() {
    return this.adminService.listCategories();
  }

  @Post("categories")
  @Roles("SuperAdmin", "Admin")
  createCategory(@Body() dto: { name: string; slug: string; parentId?: string; orderIndex?: number }) {
    return this.adminService.createCategory(dto);
  }

  @Patch("categories/:id")
  @Roles("SuperAdmin", "Admin")
  updateCategory(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateCategory(id, dto);
  }

  @Delete("categories/:id")
  @Roles("SuperAdmin", "Admin")
  deleteCategory(@Param("id") id: string) {
    return this.adminService.deleteCategory(id);
  }

  @Get("treatments")
  @Roles("SuperAdmin", "Admin")
  listTreatments() {
    return this.adminService.listTreatments();
  }

  @Post("treatments")
  @Roles("SuperAdmin", "Admin")
  createTreatment(@Body() dto: any) {
    return this.adminService.createTreatment(dto);
  }

  @Patch("treatments/:id")
  @Roles("SuperAdmin", "Admin")
  updateTreatment(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateTreatment(id, dto);
  }

  @Delete("treatments/:id")
  @Roles("SuperAdmin", "Admin")
  deleteTreatment(@Param("id") id: string) {
    return this.adminService.deleteTreatment(id);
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
  ) {
    return this.adminService.createCoupon(dto);
  }

  @Patch("coupons/:id")
  @Roles("SuperAdmin", "Admin")
  updateCoupon(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateCoupon(id, dto);
  }

  @Delete("coupons/:id")
  @Roles("SuperAdmin", "Admin")
  deleteCoupon(@Param("id") id: string) {
    return this.adminService.deleteCoupon(id);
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
  updateFeatureFlag(@Param("id") id: string, @Body() dto: { enabled?: boolean; description?: string }) {
    return this.adminService.updateFeatureFlag(id, dto);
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
    @Body() dto: { status?: string; priority?: string },
  ) {
    return this.adminService.updateSupportTicket(id, dto);
  }

  @Get("settings")
  @Roles("SuperAdmin", "Admin")
  getSettings() {
    return this.adminService.getSettings();
  }

  @Patch("settings/:key")
  @Roles("SuperAdmin")
  updateSetting(@Param("key") key: string, @Body() dto: { value: any }) {
    return this.adminService.upsertSetting(key, dto.value);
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
  moderateReview(@Param("id") id: string, @Body() dto: { status: string }) {
    return this.adminService.moderateReview(id, dto);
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
  ) {
    return this.adminService.createCmsPage(dto);
  }

  @Patch("cms/pages/:id")
  @Roles("SuperAdmin", "Admin")
  updateCmsPage(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateCmsPage(id, dto);
  }

  @Delete("cms/pages/:id")
  @Roles("SuperAdmin", "Admin")
  deleteCmsPage(@Param("id") id: string) {
    return this.adminService.deleteCmsPage(id);
  }

  @Post("cms/pages/:id/blocks")
  @Roles("SuperAdmin", "Admin")
  createBlock(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adminDto.CreateBlockSchema)) dto: adminDto.CreateBlockDto,
  ) {
    return this.adminService.createBlock(id, dto);
  }

  @Patch("cms/blocks/:id")
  @Roles("SuperAdmin", "Admin")
  updateBlock(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateBlock(id, dto);
  }

  @Delete("cms/blocks/:id")
  @Roles("SuperAdmin", "Admin")
  deleteBlock(@Param("id") id: string) {
    return this.adminService.deleteBlock(id);
  }

  @Get("cms/menus")
  @Roles("SuperAdmin", "Admin")
  listCmsMenus() {
    return this.adminService.listCmsMenus();
  }

  @Post("cms/menus")
  @Roles("SuperAdmin", "Admin")
  createMenu(@Body() dto: any) {
    return this.adminService.createMenu(dto);
  }

  @Patch("cms/menus/:id")
  @Roles("SuperAdmin", "Admin")
  updateMenu(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateMenu(id, dto);
  }

  @Delete("cms/menus/:id")
  @Roles("SuperAdmin", "Admin")
  deleteMenu(@Param("id") id: string) {
    return this.adminService.deleteMenu(id);
  }

  @Post("cms/menus/:id/items")
  @Roles("SuperAdmin", "Admin")
  createMenuItem(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.createMenuItem(id, dto);
  }

  @Patch("cms/menus/items/:id")
  @Roles("SuperAdmin", "Admin")
  updateMenuItem(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateMenuItem(id, dto);
  }

  @Delete("cms/menus/items/:id")
  @Roles("SuperAdmin", "Admin")
  deleteMenuItem(@Param("id") id: string) {
    return this.adminService.deleteMenuItem(id);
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
  ) {
    return this.adminService.createBlogPost(dto);
  }

  @Patch("blog/posts/:id")
  @Roles("SuperAdmin", "Admin")
  updateBlogPost(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateBlogPost(id, dto);
  }

  @Delete("blog/posts/:id")
  @Roles("SuperAdmin", "Admin")
  deleteBlogPost(@Param("id") id: string) {
    return this.adminService.deleteBlogPost(id);
  }

  @Get("blog/categories")
  @Roles("SuperAdmin", "Admin")
  listBlogCategories() {
    return this.adminService.listBlogCategories();
  }

  @Post("blog/categories")
  @Roles("SuperAdmin", "Admin")
  createBlogCategory(@Body() dto: any) {
    return this.adminService.createBlogCategory(dto);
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
  ) {
    return this.adminService.createQuestionnaire(dto);
  }

  @Patch("questionnaires/:id")
  @Roles("SuperAdmin", "Admin")
  updateQuestionnaire(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateQuestionnaire(id, dto);
  }

  @Delete("questionnaires/:id")
  @Roles("SuperAdmin", "Admin")
  deleteQuestionnaire(@Param("id") id: string) {
    return this.adminService.deleteQuestionnaire(id);
  }

  @Post("questionnaires/:templateId/questions")
  @Roles("SuperAdmin", "Admin")
  createQuestion(
    @Param("templateId") templateId: string,
    @Body(new ZodValidationPipe(adminDto.CreateQuestionSchema)) dto: adminDto.CreateQuestionDto,
  ) {
    return this.adminService.createQuestion(templateId, dto);
  }

  @Patch("questions/:id")
  @Roles("SuperAdmin", "Admin")
  updateQuestion(@Param("id") id: string, @Body() dto: any) {
    return this.adminService.updateQuestion(id, dto);
  }

  @Delete("questions/:id")
  @Roles("SuperAdmin", "Admin")
  deleteQuestion(@Param("id") id: string) {
    return this.adminService.deleteQuestion(id);
  }
}
