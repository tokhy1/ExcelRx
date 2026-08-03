import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { db } from "@excelrx/database";
import { consultations, doctors, questionnaireResponses } from "@excelrx/database";
import { eq, desc } from "@excelrx/database";

@Injectable()
export class ConsultationService {
  /** Start a new consultation for a treatment */
  async create(patientId: string, treatmentId: string) {
    const [consultation] = await db
      .insert(consultations)
      .values({
        patientId,
        treatmentId,
        status: "pending",
      })
      .returning();

    return consultation;
  }

  /** List consultations for a patient */
  async listForUser(userId: string) {
    return db
      .select({
        id: consultations.id,
        status: consultations.status,
        treatmentId: consultations.treatmentId,
        clinicalNotes: consultations.clinicalNotes,
        rejectionReason: consultations.rejectionReason,
        startedAt: consultations.startedAt,
        reviewedAt: consultations.reviewedAt,
        createdAt: consultations.createdAt,
      })
      .from(consultations)
      .where(eq(consultations.patientId, userId))
      .orderBy(desc(consultations.createdAt));
  }

  /** Get a single consultation with responses */
  async getById(consultationId: string, userId?: string) {
    const [consultation] = await db
      .select()
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) throw new NotFoundException("Consultation not found");
    if (userId && consultation.patientId !== userId) {
      throw new BadRequestException("Not your consultation");
    }

    const responses = await db
      .select({
        id: questionnaireResponses.id,
        questionId: questionnaireResponses.questionId,
        answerValue: questionnaireResponses.answerValue,
        isFlagged: questionnaireResponses.isFlagged,
        createdAt: questionnaireResponses.createdAt,
      })
      .from(questionnaireResponses)
      .where(eq(questionnaireResponses.consultationId, consultationId));

    return { ...consultation, responses };
  }

  /** Doctor review: approve, reject, or request more info */
  async review(
    consultationId: string,
    doctorUserId: string,
    decision: { action: "approve" | "reject" | "request_info"; notes?: string; reason?: string },
  ) {
    const [doctor] = await db
      .select({ id: doctors.id })
      .from(doctors)
      .where(eq(doctors.userId, doctorUserId))
      .limit(1);

    if (!doctor) throw new BadRequestException("You are not registered as a doctor");

    const [consultation] = await db
      .select({ id: consultations.id, status: consultations.status })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) throw new NotFoundException("Consultation not found");
    if (consultation.status !== "reviewing" && consultation.status !== "pending") {
      throw new BadRequestException(`Consultation is ${consultation.status}, not awaiting review`);
    }

    const statusMap = {
      approve: "approved",
      reject: "rejected",
      request_info: "info_required",
    };

    await db
      .update(consultations)
      .set({
        doctorId: doctor.id,
        status: statusMap[decision.action],
        clinicalNotes: decision.notes ?? null,
        rejectionReason: decision.action === "reject" ? decision.reason ?? null : null,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(consultations.id, consultationId));

    return {
      message: `Consultation ${decision.action === "approve" ? "approved" : decision.action === "reject" ? "rejected" : "marked for more information"}`,
      status: statusMap[decision.action],
    };
  }

  /** List all consultations pending review (doctor view) */
  async listPendingReviews() {
    return db
      .select({
        id: consultations.id,
        patientId: consultations.patientId,
        treatmentId: consultations.treatmentId,
        status: consultations.status,
        startedAt: consultations.startedAt,
        createdAt: consultations.createdAt,
      })
      .from(consultations)
      .where(eq(consultations.status, "reviewing"))
      .orderBy(desc(consultations.createdAt));
  }
}
