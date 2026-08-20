import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { db } from "@excelrx/database";
import {
  consultations,
  doctors,
  inventory,
  orderItems,
  orderStatusHistory,
  orders,
  pharmacists,
  prescriptions,
  treatmentProducts,
  products,
  users,
  treatments,
} from "@excelrx/database";
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import type { JwtPayload } from "../common/decorators/current-user.decorator";

export function prescriptionValidUntil(issuedAt: Date): Date {
  const validUntil = new Date(issuedAt);
  validUntil.setMonth(validUntil.getMonth() + 6);
  return validUntil;
}

@Injectable()
export class PrescriptionsService {
  async listForUser(currentUser: JwtPayload, params: { status?: string; limit?: number; offset?: number } = {}) {
    const visibility = await this.buildVisibilityConditions(currentUser);
    const conditions: unknown[] = [];

    if (params.status) conditions.push(eq(prescriptions.status, params.status));
    if (visibility) conditions.push(visibility);

    const items = await db
      .select({
        id: prescriptions.id,
        consultationId: prescriptions.consultationId,
        doctorId: prescriptions.doctorId,
        pharmacistId: prescriptions.pharmacistId,
        status: prescriptions.status,
        validUntil: prescriptions.validUntil,
        issuedAt: prescriptions.issuedAt,
        dispensedAt: prescriptions.dispensedAt,
        pdfUrl: prescriptions.pdfUrl,
        patientId: consultations.patientId,
        treatmentId: consultations.treatmentId,
        patientEmail: users.email,
        patientFirstName: users.firstName,
        patientLastName: users.lastName,
        treatmentName: treatments.name,
      })
      .from(prescriptions)
      .innerJoin(consultations, eq(prescriptions.consultationId, consultations.id))
      .leftJoin(users, eq(consultations.patientId, users.id))
      .leftJoin(treatments, eq(consultations.treatmentId, treatments.id))
      .where(and(...(conditions as any[])))
      .orderBy(desc(prescriptions.issuedAt))
      .limit(params.limit || 20)
      .offset(params.offset || 0);

    const [countResult] = await db
      .select({ total: sql<number>`count(*)` })
      .from(prescriptions)
      .innerJoin(consultations, eq(prescriptions.consultationId, consultations.id))
      .where(and(...(conditions as any[])));

    return { items, total: Number(countResult?.total ?? items.length) };
  }

  async getById(prescriptionId: string, currentUser: JwtPayload) {
    const visibility = await this.buildVisibilityConditions(currentUser);
    const conditions = [eq(prescriptions.id, prescriptionId)];
    if (visibility) conditions.push(visibility as any);

    const [prescription] = await db
      .select({
        id: prescriptions.id,
        consultationId: prescriptions.consultationId,
        doctorId: prescriptions.doctorId,
        pharmacistId: prescriptions.pharmacistId,
        status: prescriptions.status,
        validUntil: prescriptions.validUntil,
        issuedAt: prescriptions.issuedAt,
        dispensedAt: prescriptions.dispensedAt,
        pdfUrl: prescriptions.pdfUrl,
        patientId: consultations.patientId,
        treatmentId: consultations.treatmentId,
      })
      .from(prescriptions)
      .innerJoin(consultations, eq(prescriptions.consultationId, consultations.id))
      .where(and(...conditions))
      .limit(1);

    if (!prescription) throw new NotFoundException("Prescription not found");
    return prescription;
  }

  async dispense(prescriptionId: string, currentUser: JwtPayload) {
    const [pharmacist] = await db
      .select({ id: pharmacists.id })
      .from(pharmacists)
      .where(eq(pharmacists.userId, currentUser.sub))
      .limit(1);

    if (!pharmacist) {
      throw new BadRequestException("You are not registered as a pharmacist");
    }

    return db.transaction(async (tx) => {
      const [prescription] = await tx
        .select({
          id: prescriptions.id,
          status: prescriptions.status,
          consultationId: prescriptions.consultationId,
        })
        .from(prescriptions)
        .where(eq(prescriptions.id, prescriptionId))
        .limit(1);

      if (!prescription) throw new NotFoundException("Prescription not found");
      if (prescription.status !== "issued") {
        throw new BadRequestException(`Prescription is ${prescription.status}, not awaiting dispensing`);
      }

      const [updated] = await tx
        .update(prescriptions)
        .set({
          status: "dispensed",
          pharmacistId: pharmacist.id,
          dispensedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(prescriptions.id, prescriptionId))
        .returning();

      const [order] = await tx
        .select({ id: orders.id, status: orders.status })
        .from(orders)
        .where(and(eq(orders.consultationId, prescription.consultationId), eq(orders.status, "processing")))
        .limit(1);

      if (order) {
        await tx
          .update(orders)
          .set({ status: "dispensed", updatedAt: new Date() })
          .where(eq(orders.id, order.id));

        await tx.insert(orderStatusHistory).values({
          orderId: order.id,
          fromStatus: order.status,
          toStatus: "dispensed",
          changedBy: currentUser.sub,
          note: "Prescription dispensed by pharmacist",
        });

        const items = await tx
          .select({ variantId: orderItems.variantId, quantity: orderItems.quantity })
          .from(orderItems)
          .where(eq(orderItems.orderId, order.id));

        for (const item of items) {
          await tx
            .update(inventory)
            .set({
              quantity: sql`GREATEST(${inventory.quantity} - ${item.quantity}, 0)`,
              updatedAt: new Date(),
            })
            .where(eq(inventory.variantId, item.variantId));
        }
      }

      return updated;
    });
  }

  private async buildVisibilityConditions(currentUser: JwtPayload) {
    if (currentUser.roles.some((role) => role === "SuperAdmin" || role === "Admin")) {
      return null;
    }

    const conditions = [eq(consultations.patientId, currentUser.sub)];

    if (currentUser.roles.includes("Doctor")) {
      const [doctor] = await db
        .select({ id: doctors.id })
        .from(doctors)
        .where(eq(doctors.userId, currentUser.sub))
        .limit(1);
      if (doctor) conditions.push(eq(prescriptions.doctorId, doctor.id));
    }

    if (currentUser.roles.includes("Pharmacist")) {
      const [pharmacist] = await db
        .select({ id: pharmacists.id })
        .from(pharmacists)
        .where(eq(pharmacists.userId, currentUser.sub))
        .limit(1);
      if (pharmacist) {
        conditions.push(or(eq(prescriptions.pharmacistId, pharmacist.id), isNull(prescriptions.pharmacistId)) as any);
      }
    }

    return or(...(conditions as any[]));
  }
}
