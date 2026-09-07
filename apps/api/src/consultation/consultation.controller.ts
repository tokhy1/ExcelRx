import {
  Controller, Get, Post, Patch, Body, Param, Req, HttpCode, HttpStatus, UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { ConsultationService } from "./consultation.service";
import { QuestionnaireService } from "../questionnaire/questionnaire.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RequireAuthOnly, Permissions, PermissionsAny } from "../common/decorators/permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";

@Controller()
export class ConsultationController {
  constructor(
    private readonly consultationService: ConsultationService,
    private readonly questionnaireService: QuestionnaireService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("consultations")
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() body: { treatmentId: string; selectedVariantId?: string },
  ) {
    return this.consultationService.create(user.sub, body.treatmentId, body.selectedVariantId);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("consultations")
  async listMine(@CurrentUser() user: JwtPayload) {
    return this.consultationService.listForUser(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("consultations/:id")
  async getById(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.consultationService.getById(id, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("consultations/:id/questionnaire")
  @HttpCode(HttpStatus.OK)
  async submitQuestionnaire(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { answers: Array<{ questionId: string; value: any }> },
    @Req() req: Request,
  ) {
    return this.questionnaireService.submitAnswers(id, user.sub, body.answers);
  }

  @UseGuards(JwtAuthGuard)
  @PermissionsAny("consultations:review", "consultations:approve", "consultations:reject", "consultations:request_info")
  @Patch("consultations/:id/review")
  @HttpCode(HttpStatus.OK)
  async review(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { action: "approve" | "reject" | "request_info"; notes?: string; reason?: string },
  ) {
    return this.consultationService.review(id, user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Permissions("consultations:read")
  @Get("admin/reviews/pending")
  async pendingReviews() {
    return this.consultationService.listPendingReviews();
  }
}
