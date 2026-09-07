import { Controller, Get, Param } from "@nestjs/common";
import { QuestionnaireService } from "./questionnaire.service";
import { Public } from "../common/decorators/public.decorator";

@Controller("questionnaire")
export class QuestionnaireController {
  constructor(private readonly questionnaireService: QuestionnaireService) {}

  @Public()
  @Get(":treatmentSlug")
  async getTemplate(@Param("treatmentSlug") treatmentSlug: string) {
    return this.questionnaireService.getTemplateByTreatment(treatmentSlug);
  }
}
