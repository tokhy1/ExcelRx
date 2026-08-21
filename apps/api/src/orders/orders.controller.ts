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
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { RequireAuthOnly, Roles } from "../common/decorators/permissions.decorator";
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
    return this.ordersService.getOrderById(id, user.sub);
  }

  @Patch(":id/status")
  @Roles("SuperAdmin", "Admin", "Pharmacist", "Doctor")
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
    const order = await this.ordersService.getOrderById(id, user.sub);
    if (!order) {
      throw new BadRequestException("Order not found");
    }
    
    const pdfUrl = await this.invoiceService.generateInvoice(id);
    return { pdfUrl, orderId: id };
  }

  @Get(":id/invoice")
  @RequireAuthOnly()
  async getInvoice(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ) {
    const order = await this.ordersService.getOrderById(id, user.sub);
    if (!order) {
      throw new BadRequestException("Order not found");
    }

    // Lazily generate the invoice on first request so "Download Invoice" always
    // works for a real order. getInvoiceByOrderId() returns null when none
    // exists, which previously serialized to an empty 200 body and broke the
    // client's JSON parse ("Unexpected end of JSON input"). We now return a
    // proper { pdfUrl } payload.
    const existing = await this.invoiceService.getInvoiceByOrderId(id);
    if (existing?.pdfUrl) {
      return { pdfUrl: existing.pdfUrl, orderId: id };
    }
    const pdfUrl = await this.invoiceService.generateInvoice(id);
    return { pdfUrl, orderId: id };
  }

  @Patch(":id")
  @Roles("SuperAdmin", "Admin", "Pharmacist", "Doctor")
  @HttpCode(HttpStatus.OK)
  async updateOrder(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: any,
  ) {
    return this.ordersService.updateOrder(id, body);
  }
}

