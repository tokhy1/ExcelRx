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
} from "@nestjs/common";
import { Response } from "express";
import { AdminService } from "./admin.service";
import { Roles } from "../common/decorators/permissions.decorator";

@Controller("admin")
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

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

  @Patch("users/:id")
  @Roles("SuperAdmin", "Admin")
  updateUser(@Param("id") id: string, @Body() dto: { status?: string; roles?: string[] }) {
    return this.adminService.updateUser(id, dto);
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
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Post("products")
  @Roles("SuperAdmin", "Admin")
  createProduct(
    @Body()
    dto: {
      name: string;
      slug: string;
      description?: string;
      isPrescriptionOnly?: boolean;
      categoryId?: string;
      status?: string;
    },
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
  createCoupon(@Body() dto: any) {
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
  ) {
    return this.adminService.listSupportTickets({
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
      status,
    });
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
}
