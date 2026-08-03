import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus, UseGuards, SetMetadata } from "@nestjs/common";
import { QuestionnaireService } from "./questionnaire.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RequireAuthOnly } from "../common/decorators/permissions.decorator";
import { IS_PUBLIC_KEY } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { JwtPayload } from "../common/decorators/current-user.decorator";

@SetMetadata(IS_PUBLIC_KEY, true)
@Controller("questionnaire")
export class QuestionnaireController {
  constructor(private readonly questionnaireService: QuestionnaireService) {}

  @Get(":treatmentSlug")
  async getTemplate(@Param("treatmentSlug") treatmentSlug: string) {
    return this.questionnaireService.getTemplateByTreatment(treatmentSlug);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post(":consultationId/answers")
  @HttpCode(HttpStatus.OK)
  async submitAnswers(
    @Param("consultationId") consultationId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { answers: Array<{ questionId: string; value: any }> },
  ) {
    return this.questionnaireService.submitAnswers(
      consultationId,
      user.sub,
      body.answers,
    );
  }
}
