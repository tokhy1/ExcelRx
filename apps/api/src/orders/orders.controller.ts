import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { InvoiceService } from "./invoice.service";
import { StorageService } from "@excelrx/storage";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { RequireAuthOnly, Permissions } from "../common/decorators/permissions.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";
import { z } from "zod";

const statusUpdateSchema = z.object({
  status: z.string().min(1),
  note: z.string().optional(),
});

@Controller("orders")
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly invoiceService: InvoiceService,
    private readonly storageService: StorageService,
  ) {}

  @Get()
  @RequireAuthOnly()
  async listOrders(
    @CurrentUser() user: JwtPayload,
    @Query("status") status?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.ordersService.getOrders(user.sub, {
      status,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    });
  }

  @Get("by-consultation/:consultationId")
  @RequireAuthOnly()
  async getOrderByConsultation(
    @CurrentUser() user: JwtPayload,
    @Param("consultationId") consultationId: string,
  ) {
    return this.ordersService.getOrderByConsultation(consultationId, user.sub);
  }

  @Get(":id")
  @RequireAuthOnly()
  async getOrder(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const isStaff =
      user.permissions?.includes("orders:read") ||
      user.roles?.some((r) => ["SuperAdmin", "Admin", "Pharmacist", "Doctor", "Support"].includes(r));
    return this.ordersService.getOrderById(id, isStaff ? undefined : user.sub);
  }

  @Patch(":id/status")
  @Permissions("orders:manage_status")
  @HttpCode(HttpStatus.OK)
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: any,
  ) {
    const parsed = statusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) => i.message).join(", "),
      );
    }
    return this.ordersService.updateStatus(id, {
      status: parsed.data.status,
      changedBy: user.sub,
      note: parsed.data.note,
    });
  }

  @Post(":id/invoice")
  @RequireAuthOnly()
  @HttpCode(HttpStatus.OK)
  async generateInvoice(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ) {
    const isStaff =
      user.permissions?.includes("orders:read") ||
      user.roles?.some((r) => ["SuperAdmin", "Admin", "Pharmacist", "Doctor", "Support"].includes(r));
    const order = await this.ordersService.getOrderById(id, isStaff ? undefined : user.sub);
    if (!order) {
      throw new BadRequestException("Order not found");
    }
    
    const key = await this.invoiceService.generateInvoice(id);
    const pdfUrl = await this.storageService.getSignedUrl(key);
    return { pdfUrl, orderId: id };
  }

  @Get(":id/invoice")
  @RequireAuthOnly()
  async getInvoice(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ) {
    const isStaff =
      user.permissions?.includes("orders:read") ||
      user.roles?.some((r) => ["SuperAdmin", "Admin", "Pharmacist", "Doctor", "Support"].includes(r));
    const order = await this.ordersService.getOrderById(id, isStaff ? undefined : user.sub);
    if (!order) {
      throw new BadRequestException("Order not found");
    }

    // Lazily generate the invoice on first request so "Download Invoice" always
    // works for a real order. We return a time-limited presigned URL (the bucket
    // is private) whose host is browser-reachable, instead of the internal
    // storage URL which the client cannot resolve.
    const existing = await this.invoiceService.getInvoiceByOrderId(id);
    if (existing?.pdfUrl) {
      const pdfUrl = await this.storageService.getSignedUrl(existing.pdfUrl);
      return { pdfUrl, orderId: id };
    }
    const generatedKey = await this.invoiceService.generateInvoice(id);
    const pdfUrl = await this.storageService.getSignedUrl(generatedKey);
    return { pdfUrl, orderId: id };
  }

  @Patch(":id")
  @Permissions("orders:manage_status")
  @HttpCode(HttpStatus.OK)
  async updateOrder(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: any,
  ) {
    return this.ordersService.updateOrder(id, body);
  }

  /** Patient-facing: snapshot the final shipping address into an order. */
  @Patch(":id/shipping-address")
  @RequireAuthOnly()
  @HttpCode(HttpStatus.OK)
  async updateShippingAddress(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const schema = z.object({
      name: z.string().optional(),
      line1: z.string().min(1, "Address line 1 is required"),
      line2: z.string().optional(),
      city: z.string().min(1, "City is required"),
      county: z.string().optional(),
      postcode: z.string().min(1, "Postcode is required"),
      country: z.string().default("GB"),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) => i.message).join(", "),
      );
    }
    return this.ordersService.updateShippingAddress(id, user.sub, parsed.data);
  }
}

