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

  /**
   * Normalize flag rules from any persisted/incoming shape into a clean FlagRule[].
   * Handles every failure mode from the bug report:
   *  - undefined / null / missing            -> []
   *  - incorrectly serialized (JSON string)  -> parsed then normalized
   *  - wrong type (legacy object shape)       -> mapped to the canonical array
   *  - malformed (bad array entries)          -> only well-formed rules kept
   * Returns [] (no rules) as the safe default for anything unusable.
   */
  private normalizeFlagRules(input: unknown): FlagRule[] {
    if (input == null) return [];

    let rules: unknown = input;

    if (typeof rules === "string") {
      let parsed: unknown = rules.trim();
      if ((parsed as string).length === 0) return [];
      // A jsonb string value is double-encoded; keep parsing until it is no longer a string.
      for (let i = 0; i < 3; i++) {
        if (typeof parsed !== "string") break;
        try {
          parsed = JSON.parse(parsed as string);
        } catch {
          return [];
        }
      }
      rules = parsed;
    }

    if (!Array.isArray(rules)) {
      if (rules && typeof rules === "object" && Array.isArray((rules as Record<string, unknown>).rules)) {
        return this.normalizeFlagRules((rules as Record<string, unknown>).rules);
      }
      if (
        rules &&
        typeof rules === "object" &&
        ("reject" in rules || "refer" in rules || "accept" in rules)
      ) {
        const mapped: FlagRule[] = [];
        const collect = (values: unknown, action: "reject" | "refer" | "flag") => {
          if (Array.isArray(values)) {
            for (const v of values) mapped.push({ operator: "in", value: [v], action });
          }
        };
        collect((rules as Record<string, unknown>).reject, "reject");
        collect((rules as Record<string, unknown>).refer, "refer");
        collect((rules as Record<string, unknown>).accept, "flag");
        return mapped;
      }
      return [];
    }

    return rules
      .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
      .filter((r) => typeof r.operator === "string" && typeof r.action === "string")
      .map((r) => ({
        operator: r.operator as FlagRule["operator"],
        value: r.value,
        action: r.action as FlagRule["action"],
        message: typeof r.message === "string" ? r.message : undefined,
      }));
  }

  /** Evaluate a single answer against flag rules */
  evaluateAnswer(
    answer: any,
    flagRules: FlagRule[] | null,
  ): { isFlagged: boolean; action?: "reject" | "refer" | "flag"; message?: string } {
    const rules = this.normalizeFlagRules(flagRules);
    if (rules.length === 0) return { isFlagged: false };

    for (const rule of rules) {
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
          (question.flagRules as FlagRule[] | null) ?? null,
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
        // Hard rejection: a questionnaire answer matched a disqualifying rule.
        // The consultation is closed immediately without doctor review.
        newStatus = "rejected";
        responseMessage = "Consultation automatically rejected due to flagged answers.";
      } else if (hasRefer) {
        // Refer to doctor: one or more answers need clinical assessment.
        // The consultation stays in `reviewing` so a doctor sees it in the queue.
        // isFlagged=true on the individual responses is what signals the doctor
        // which answers need attention.
        // NOTE: `info_required` is ONLY set by a doctor via the review endpoint
        // when they explicitly request more information from the patient.
        newStatus = "reviewing";
        responseMessage = "Answers submitted. A doctor will review your responses.";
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
