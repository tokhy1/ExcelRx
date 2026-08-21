import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { db } from "@excelrx/database";
import {
  questionnaireTemplates,
  questionnaireQuestions,
  questionnaireResponses,
  questionnaireAnswerAudit,
  consultations,
  treatments,
} from "@excelrx/database";
import { eq, and, asc } from "@excelrx/database";

interface FlagRule {
  operator: "equals" | "not_equals" | "in" | "gt" | "lt" | "gte" | "lte";
  value: any;
  action: "reject" | "refer" | "flag";
  message?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class QuestionnaireService {
  /** Get the active questionnaire template + ordered questions for a treatment */
  async getTemplateByTreatment(treatmentSlug: string) {
    const [treatment] = await db
      .select({ id: treatments.id })
      .from(treatments)
      .where(eq(treatments.slug, treatmentSlug))
      .limit(1);

    if (!treatment) throw new NotFoundException("Treatment not found");

    const [template] = await db
      .select({
        id: questionnaireTemplates.id,
        title: questionnaireTemplates.title,
        version: questionnaireTemplates.version,
      })
      .from(questionnaireTemplates)
      .where(
        and(
          eq(questionnaireTemplates.treatmentId, treatment.id),
          eq(questionnaireTemplates.isActive, true),
        ),
      )
      .limit(1);

    if (!template) {
      return { template: null, questions: [] };
    }

    const questions = await db
      .select({
        id: questionnaireQuestions.id,
        questionText: questionnaireQuestions.questionText,
        type: questionnaireQuestions.type,
        options: questionnaireQuestions.options,
        isRequired: questionnaireQuestions.isRequired,
        orderIndex: questionnaireQuestions.orderIndex,
        flagRules: questionnaireQuestions.flagRules,
      })
      .from(questionnaireQuestions)
      .where(eq(questionnaireQuestions.templateId, template.id))
      .orderBy(asc(questionnaireQuestions.orderIndex));

    return { template, questions };
  }

  /** Evaluate a single answer against flag rules */
  evaluateAnswer(
    answer: any,
    flagRules: FlagRule[] | null,
  ): { isFlagged: boolean; action?: "reject" | "refer" | "flag"; message?: string } {
    if (!flagRules || !Array.isArray(flagRules) || flagRules.length === 0) return { isFlagged: false };

    for (const rule of flagRules) {
      let match = false;
      switch (rule.operator) {
        case "equals": match = String(answer) === String(rule.value); break;
        case "not_equals": match = String(answer) !== String(rule.value); break;
        case "in": match = Array.isArray(rule.value) && rule.value.includes(answer); break;
        case "gt": match = Number(answer) > Number(rule.value); break;
        case "lt": match = Number(answer) < Number(rule.value); break;
        case "gte": match = Number(answer) >= Number(rule.value); break;
        case "lte": match = Number(answer) <= Number(rule.value); break;
      }
      if (match) {
        return {
          isFlagged: true,
          action: rule.action,
          message: rule.message || `Answer flagged (${rule.action})`,
        };
      }
    }
    return { isFlagged: false };
  }

  /** Submit answers — evaluates blocking logic + records audit */
  async submitAnswers(
    consultationId: string,
    userId: string,
    answers: Array<{ questionId: string; value: any }>,
  ) {
    const [consultation] = await db
      .select({ id: consultations.id, status: consultations.status, patientId: consultations.patientId })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) throw new NotFoundException("Consultation not found");
    if (consultation.patientId !== userId) throw new BadRequestException("Not your consultation");
    if (consultation.status !== "pending" && consultation.status !== "info_required") {
      throw new BadRequestException(`Consultation is already ${consultation.status}`);
    }

    const { flaggedAnswers, newStatus, responseMessage } = await db.transaction(async (tx) => {
      const flaggedAnswers: Array<{ questionId: string; action: string; message?: string }> = [];

      for (const answer of answers) {
        if (typeof answer.questionId !== "string" || !UUID_RE.test(answer.questionId)) {
          continue;
        }

        const [question] = await tx
          .select({ flagRules: questionnaireQuestions.flagRules })
          .from(questionnaireQuestions)
          .where(eq(questionnaireQuestions.id, answer.questionId))
          .limit(1);

        if (!question) continue;

        const result = this.evaluateAnswer(
          answer.value,
          (question.flagRules ?? []) as unknown as FlagRule[],
        );

        const [response] = await tx
          .insert(questionnaireResponses)
          .values({
            consultationId,
            questionId: answer.questionId,
            answerValue: answer.value,
            isFlagged: result.isFlagged,
          })
          .returning({ id: questionnaireResponses.id });

        if (response) {
          await tx.insert(questionnaireAnswerAudit).values({
            responseId: response.id,
            newValue: { value: answer.value },
            changedBy: userId,
            actionType: "INITIAL_SUBMIT",
          });
        }

        if (result.isFlagged && result.action) {
          flaggedAnswers.push({
            questionId: answer.questionId,
            action: result.action,
            message: result.message,
          });
        }
      }

      const hasReject = flaggedAnswers.some((f) => f.action === "reject");
      const hasRefer = flaggedAnswers.some((f) => f.action === "refer");

      let newStatus = "reviewing";
      let responseMessage = "Answers submitted. Waiting for doctor review.";

      if (hasReject) {
        newStatus = "rejected";
        responseMessage = "Consultation automatically rejected due to flagged answers.";
      } else if (hasRefer) {
        newStatus = "info_required";
        responseMessage = "Additional information requested. Please review your answers.";
      }

      await tx
        .update(consultations)
        .set({ status: newStatus, updatedAt: new Date() })
        .where(eq(consultations.id, consultationId));

      return { flaggedAnswers, newStatus, responseMessage };
    });

    return {
      message: responseMessage,
      status: newStatus,
      flaggedAnswers: flaggedAnswers.length > 0 ? flaggedAnswers : undefined,
    };
  }
}
