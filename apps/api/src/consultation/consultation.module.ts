import { Module } from "@nestjs/common";
import { ConsultationController } from "./consultation.controller";
import { ConsultationService } from "./consultation.service";
import { QuestionnaireModule } from "../questionnaire/questionnaire.module";
import { PrescriptionsModule } from "../prescriptions/prescriptions.module";

@Module({
  imports: [QuestionnaireModule, PrescriptionsModule],
  controllers: [ConsultationController],
  providers: [ConsultationService],
  exports: [ConsultationService],
})
export class ConsultationModule {}

