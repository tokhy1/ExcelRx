import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  Headers,
  RawBodyRequest,
  HttpCode,
  HttpStatus,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { PaymentsService } from "./payments.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";
import { RequireAuthOnly, PermissionsAny } from "../common/decorators/permissions.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";
import { Request } from "express";
import { z } from "zod";

import { validateLondonPostcode } from "@excelrx/utils";

const UK_COUNTRY_ALIASES = ["GB", "UK", "United Kingdom", "united kingdom", "uk", "gb"];

/** Normalize any UK country alias to the canonical ISO-3166 alpha-2 code "GB". */
function toCanonicalCountry(country: string): string {
  if (UK_COUNTRY_ALIASES.includes(country)) return "GB";
  return country; // will fail the refine below
}

const paymentIntentSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.number().int().min(1).max(50).default(1),
      }),
    )
    .max(20)
    .optional(),
  consultationId: z.string().uuid().optional(),
  idempotencyKey: z.string().min(1).max(255).optional(),
  shippingAddress: z
    .object({
      name: z.string().optional(),
      line1: z.string().min(1),
      line2: z.string().optional(),
      city: z.string().min(1),
      county: z.string().optional(),
      postcode: z.string().min(1),
      country: z.string().default("GB").transform(toCanonicalCountry),
    })
    .refine((a) => a.country === "GB", {
      message: "Address country must be United Kingdom",
    })
    .refine((a) => validateLondonPostcode(a.postcode).valid && validateLondonPostcode(a.postcode).isLondon, {
      message: "Delivery is restricted to London and Greater London addresses",
    })
    .optional(),
  billingAddress: z
    .object({
      name: z.string().optional(),
      line1: z.string().min(1),
      line2: z.string().optional(),
      city: z.string().min(1),
      county: z.string().optional(),
      postcode: z.string().min(1),
      country: z.string().default("GB").transform(toCanonicalCountry),
    })
      .refine((a) => a.country === "GB", {
        message: "Address country must be United Kingdom",
      })
      .optional(),
}).refine(
  (data) => {
    // Either items must be provided OR consultationId must be provided
    return (data.items && data.items.length > 0) || data.consultationId;
  },
  {
    message: "Either items or consultationId must be provided",
  }
);

type PaymentIntentInput = z.infer<typeof paymentIntentSchema>;

@Controller("payments")
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("intent")
  @HttpCode(HttpStatus.OK)
  async createIntent(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const parsed = paymentIntentSchema.safeParse(body);
    if (!parsed.success) {
      const errorMessages = parsed.error.issues.map((i) => i.message).join(", ");
      throw new BadRequestException(errorMessages);
    }
    return this.paymentsService.createPaymentIntent({
      userId: user.sub,
      ...parsed.data,
    });
  }

  @Public()
  @SkipThrottle()
  @Post("webhook")
  @HttpCode(HttpStatus.OK)
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers("stripe-signature") signature: string,
  ) {
    if (!signature) {
      return { received: false, error: "Missing stripe-signature header" };
    }
    // Issue #7: Reject if rawBody is missing — fallback to JSON.stringify breaks signature verification
    if (!req.rawBody) {
      return { received: false, error: "Missing raw body. Ensure NestJS has rawBody: true configured." };
    }
    return this.paymentsService.processWebhook(req.rawBody, signature);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("confirm")
  @HttpCode(HttpStatus.OK)
  async confirm(
    @CurrentUser() user: JwtPayload,
    @Body() body: { orderId: string },
  ) {
    if (!body?.orderId) {
      throw new BadRequestException("orderId is required");
    }
    return this.paymentsService.confirmPayment(body.orderId, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @PermissionsAny("orders:refund", "orders:refund_partial")
  @Post("refund/:orderId")
  @HttpCode(HttpStatus.OK)
  async refund(
    @CurrentUser() user: JwtPayload,
    @Param("orderId") orderId: string,
    @Body() body: { reason?: string; amount?: number },
  ) {
    return this.paymentsService.createRefund({
      orderId,
      amount: body.amount,
      reason: body.reason,
      changedBy: user.sub,
      userPermissions: user.permissions,
      userRoles: user.roles,
    });
  }
}
