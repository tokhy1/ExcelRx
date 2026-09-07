import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { db } from "@excelrx/database";
import { formatQuestionnaireAnswer } from "../lib/questionnaire-display";
import {
  consultations,
  doctors,
  prescriptions,
  questionnaireResponses,
  questionnaireQuestions,
  medicalHistory,
  treatments,
  products,
  productVariants,
  treatmentProducts,
  users,
  orders,
} from "@excelrx/database";
import { eq, desc, inArray, and } from "@excelrx/database";
import { PrescriptionsService } from "../prescriptions/prescriptions.service";

@Injectable()
export class ConsultationService {
  constructor(private readonly prescriptionsService?: PrescriptionsService) {}
  /** Start a new consultation for a treatment */
  async create(patientId: string, treatmentId: string, selectedVariantId?: string) {
    // Resolve the patient's selected variant authoritatively: it must be an
    // active variant of a product that is actually offered for this treatment.
    // This prevents a client from associating an arbitrary variant with the
    // consultation. The price is later computed server-side from this variant.
    let resolvedVariantId: string | null = null;
    if (selectedVariantId) {
      const [allowed] = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .innerJoin(treatmentProducts, eq(treatmentProducts.productId, productVariants.productId))
        .where(
          and(
            eq(treatmentProducts.treatmentId, treatmentId),
            eq(productVariants.id, selectedVariantId),
            eq(productVariants.status, "active"),
          ),
        )
        .limit(1);

      if (!allowed) {
        throw new BadRequestException(
          "Selected variant is not available for this treatment",
        );
      }
      resolvedVariantId = selectedVariantId;
    }

    const [consultation] = await db
      .insert(consultations)
      .values({
        patientId,
        treatmentId,
        selectedVariantId: resolvedVariantId,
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
        treatmentName: treatments.name,
        treatmentSlug: treatments.slug,
        selectedVariantId: consultations.selectedVariantId,
        clinicalNotes: consultations.clinicalNotes,
        rejectionReason: consultations.rejectionReason,
        startedAt: consultations.startedAt,
        reviewedAt: consultations.reviewedAt,
        createdAt: consultations.createdAt,
      })
      .from(consultations)
      .leftJoin(treatments, eq(consultations.treatmentId, treatments.id))
      .where(eq(consultations.patientId, userId))
      .orderBy(desc(consultations.createdAt));
  }

  /** Get a single consultation with responses, treatment, order and clinical details */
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

    const [treatment] = await db
      .select({
        id: treatments.id,
        name: treatments.name,
        slug: treatments.slug,
        description: treatments.description,
      })
      .from(treatments)
      .where(eq(treatments.id, consultation.treatmentId))
      .limit(1);

    let selectedVariant = null;
    if (consultation.selectedVariantId) {
      const [v] = await db
        .select({
          id: productVariants.id,
          sku: productVariants.sku,
          strength: productVariants.strength,
          packSize: productVariants.packSize,
          price: productVariants.price,
          productName: products.name,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(eq(productVariants.id, consultation.selectedVariantId))
        .limit(1);

      if (v) {
        selectedVariant = {
          id: v.id,
          name: `${v.productName}${v.strength ? ` ${v.strength}` : ""}${v.packSize ? ` (${v.packSize})` : ""}`,
          sku: v.sku,
          price: v.price,
        };
      }
    }

    let doctorInfo = null;
    if (consultation.doctorId) {
      const [doc] = await db
        .select({
          id: doctors.id,
          gmcNumber: doctors.gmcNumber,
          firstName: users.firstName,
          lastName: users.lastName,
        })
        .from(doctors)
        .innerJoin(users, eq(doctors.userId, users.id))
        .where(eq(doctors.id, consultation.doctorId))
        .limit(1);
      if (doc) {
        doctorInfo = {
          id: doc.id,
          gmcNumber: doc.gmcNumber,
          name: `Dr. ${doc.firstName} ${doc.lastName}`,
        };
      }
    }

    const [order] = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        total: orders.total,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.consultationId, consultationId))
      .limit(1);

    const [prescription] = await db
      .select({
        id: prescriptions.id,
        status: prescriptions.status,
        validUntil: prescriptions.validUntil,
        issuedAt: prescriptions.issuedAt,
        pdfUrl: prescriptions.pdfUrl,
      })
      .from(prescriptions)
      .where(eq(prescriptions.consultationId, consultationId))
      .limit(1);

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

    const questionIds = responses.map((r) => r.questionId);
    const questions =
      questionIds.length > 0
        ? await db.query.questionnaireQuestions.findMany({
            where: inArray(questionnaireQuestions.id, questionIds),
          })
        : [];
    const questionMap = new Map(questions.map((q) => [q.id, q]));

    const answers = responses.map((r) => {
      const q = questionMap.get(r.questionId);
      return {
        questionId: r.questionId,
        questionText: q?.questionText || "Unknown question",
        answer: formatQuestionnaireAnswer(q ?? {}, r.answerValue),
        isFlagged: r.isFlagged,
      };
    });

    const [patientHistory] = await db
      .select()
      .from(medicalHistory)
      .where(eq(medicalHistory.userId, consultation.patientId))
      .limit(1);

    return {
      ...consultation,
      treatmentName: treatment?.name || "Clinical Consultation",
      treatmentSlug: treatment?.slug,
      treatmentDescription: treatment?.description,
      selectedVariant,
      doctor: doctorInfo,
      order: order ?? null,
      prescription: prescription ?? null,
      answers,
      medicalHistory: patientHistory
        ? {
            conditions: patientHistory.conditions || [],
            allergies: patientHistory.allergies || [],
            currentMedications: patientHistory.currentMedications || [],
          }
        : null,
    };
  }

  /** Doctor review: approve, reject, or request more info */
  async review(
    consultationId: string,
    doctorUserId: string,
    decision: { action: "approve" | "reject" | "request_info"; notes?: string; reason?: string },
  ) {
    let [doctor] = await db
      .select({ id: doctors.id })
      .from(doctors)
      .where(eq(doctors.userId, doctorUserId))
      .limit(1);

    // Auto-link: if the user holds the Doctor role but has no profile row yet
    // (e.g. freshly onboarded or seed ran before profile creation), create
    // a provisional profile so they can start reviewing immediately.
    // A GMC number can be added later by an admin via the Users UI.
    if (!doctor) {
      const [created] = await db
        .insert(doctors)
        .values({
          userId: doctorUserId,
          gmcNumber: `AUTO-${Date.now()}`,
          specialties: [],
          verificationStatus: "pending",
        })
        .onConflictDoNothing()
        .returning({ id: doctors.id });

      if (!created) {
        throw new BadRequestException("You are not registered as a doctor");
      }
      doctor = created;
    }

    const [consultation] = await db
      .select({ id: consultations.id, status: consultations.status })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) throw new NotFoundException("Consultation not found");

    // Allow review on: pending, reviewing, and info_required.
    // info_required: patient has answered the doctor's follow-up question and
    // the consultation is back in the doctor's queue for re-assessment.
    const reviewableStatuses = ["pending", "reviewing", "info_required"];
    if (!reviewableStatuses.includes(consultation.status)) {
      throw new BadRequestException(`Consultation is ${consultation.status}, not awaiting review`);
    }

    const statusMap = {
      approve: "approved",
      reject: "rejected",
      request_info: "info_required",
    };

    const prescription = await db.transaction(async (tx) => {
      const reviewedAt = new Date();
      await tx
        .update(consultations)
        .set({
          doctorId: doctor.id,
          status: statusMap[decision.action],
          clinicalNotes: decision.notes ?? null,
          rejectionReason: decision.action === "reject" ? decision.reason ?? null : null,
          reviewedAt,
          updatedAt: reviewedAt,
        })
        .where(eq(consultations.id, consultationId));

      if (decision.action !== "approve") {
        return null;
      }

      const validUntil = new Date(reviewedAt);
      validUntil.setMonth(validUntil.getMonth() + 6);

      const [created] = await tx
        .insert(prescriptions)
        .values({
          consultationId,
          doctorId: doctor.id,
          status: "issued",
          validUntil,
          issuedAt: reviewedAt,
        })
        .onConflictDoNothing({ target: prescriptions.consultationId })
        .returning({ id: prescriptions.id });

      return created || null;
    });

    if (prescription?.id && this.prescriptionsService) {
      this.prescriptionsService.generatePrescriptionPdf(prescription.id).catch(() => {});
    }

    return {
      message: `Consultation ${decision.action === "approve" ? "approved" : decision.action === "reject" ? "rejected" : "marked for more information"}`,
      status: statusMap[decision.action],
      ...(prescription ? { prescriptionId: prescription.id } : {}),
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
