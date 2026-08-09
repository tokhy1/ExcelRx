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
} from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { RequireAuthOnly } from "../common/decorators/permissions.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";
import { z } from "zod";

const statusUpdateSchema = z.object({
  status: z.string().min(1),
  note: z.string().optional(),
});

@Controller("orders")
@UseGuards(JwtAuthGuard)
@RequireAuthOnly()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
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

  @Get(":id")
  async getOrder(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    return this.ordersService.getOrderById(id, user.sub);
  }

  @Patch(":id/status")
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
}
