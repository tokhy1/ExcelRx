import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { db } from "@excelrx/database";
import {
  consultations,
  doctors,
  inventory,
  inventoryMovements,
  orderItems,
  orderStatusHistory,
  orders,
  pharmacists,
  prescriptions,
  treatmentProducts,
  productVariants,
  products,
  users,
  treatments,
} from "@excelrx/database";
import { and, desc, eq, exists, gte, inArray, isNull, or, sql } from "drizzle-orm";
import PDFDocument from "pdfkit";
import { StorageService } from "@excelrx/storage";
import type { JwtPayload } from "../common/decorators/current-user.decorator";

// Order statuses that mean payment has been completed and the prescription is
// eligible for pharmacy dispensing. Anything before "paid" (e.g. payment_pending,
// payment_failed, cancelled) must NOT be visible or dispensable by pharmacy.
const PHARMACY_ELIGIBLE_ORDER_STATUSES = [
  "paid",
  "processing",
  "partially_refunded",
  "dispensed",
  "shipped",
  "delivered",
  "completed",
];

export function prescriptionValidUntil(issuedAt: Date): Date {
  const validUntil = new Date(issuedAt);
  validUntil.setMonth(validUntil.getMonth() + 6);
  return validUntil;
}

@Injectable()
export class PrescriptionsService {
  constructor(private readonly storageService?: StorageService) {}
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

  async generatePrescriptionPdf(prescriptionId: string): Promise<string> {
    const [rx] = await db
      .select({
        id: prescriptions.id,
        consultationId: prescriptions.consultationId,
        doctorId: prescriptions.doctorId,
        status: prescriptions.status,
        issuedAt: prescriptions.issuedAt,
        validUntil: prescriptions.validUntil,
        pdfUrl: prescriptions.pdfUrl,
        patientId: consultations.patientId,
        treatmentId: consultations.treatmentId,
        selectedVariantId: consultations.selectedVariantId,
      })
      .from(prescriptions)
      .innerJoin(consultations, eq(prescriptions.consultationId, consultations.id))
      .where(eq(prescriptions.id, prescriptionId))
      .limit(1);

    if (!rx) throw new NotFoundException("Prescription not found");
    if (rx.pdfUrl) return rx.pdfUrl;

    const [patient] = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        phone: users.phone,
        dateOfBirth: users.dateOfBirth,
      })
      .from(users)
      .where(eq(users.id, rx.patientId))
      .limit(1);

    let doctorInfo = { name: "Dr. Prescriber", gmcNumber: "GMC Pending" };
    if (rx.doctorId) {
      const [doc] = await db
        .select({
          gmcNumber: doctors.gmcNumber,
          firstName: users.firstName,
          lastName: users.lastName,
        })
        .from(doctors)
        .innerJoin(users, eq(doctors.userId, users.id))
        .where(eq(doctors.id, rx.doctorId))
        .limit(1);

      if (doc) {
        doctorInfo = {
          name: `Dr ${doc.firstName || ""} ${doc.lastName || ""}`.trim(),
          gmcNumber: doc.gmcNumber,
        };
      }
    }

    const [treatment] = await db
      .select()
      .from(treatments)
      .where(eq(treatments.id, rx.treatmentId))
      .limit(1);

    let variantInfo: { sku?: string; strength?: string | null; packSize?: string | null; productName?: string } | null = null;
    if (rx.selectedVariantId) {
      const [v] = await db
        .select({
          sku: productVariants.sku,
          strength: productVariants.strength,
          packSize: productVariants.packSize,
          productName: products.name,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(eq(productVariants.id, rx.selectedVariantId))
        .limit(1);
      variantInfo = v || null;
    }

    // Build PDF
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    const pdfPromise = new Promise<Buffer>((resolve, reject) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", (err: Error) => reject(err));
    });

    // Clinical Prescription Layout
    doc.fontSize(18).font("Helvetica-Bold").text("PRIVATE MEDICAL PRESCRIPTION", { align: "center" });
    doc.moveDown(0.2);
    doc.fontSize(10).font("Helvetica").text("ExcelRx UK Clinical Services & Registered Pharmacy Dispensary", { align: "center" });
    doc.fontSize(9).text("GPhC Registered Pharmacy Premises #9012431 | HIW Regulated Independent Prescribing", { align: "center" });
    doc.moveDown(1);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#0d9488");
    doc.moveDown(1);

    // Meta details grid
    const startY = doc.y;
    doc.fontSize(10).font("Helvetica-Bold").text("Prescription Ref:", 50, startY);
    doc.font("Helvetica").text(`RX-${rx.id.slice(0, 8).toUpperCase()}`, 160, startY);

    doc.font("Helvetica-Bold").text("Date Issued:", 330, startY);
    doc.font("Helvetica").text(rx.issuedAt ? new Date(rx.issuedAt).toLocaleDateString("en-GB") : new Date().toLocaleDateString("en-GB"), 430, startY);

    doc.moveDown(0.8);
    const line2Y = doc.y;
    doc.font("Helvetica-Bold").text("Consultation Ref:", 50, line2Y);
    doc.font("Helvetica").text(`CON-${rx.consultationId.slice(0, 8).toUpperCase()}`, 160, line2Y);

    doc.font("Helvetica-Bold").text("Valid Until:", 330, line2Y);
    doc.font("Helvetica").text(rx.validUntil ? new Date(rx.validUntil).toLocaleDateString("en-GB") : "—", 430, line2Y);

    doc.moveDown(1.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#e2e8f0");
    doc.moveDown(1);

    // Patient & Prescriber Boxes
    const sectionY = doc.y;
    doc.fontSize(11).font("Helvetica-Bold").text("Patient Information", 50, sectionY);
    doc.fontSize(10).font("Helvetica");
    doc.text(`Name: ${patient?.firstName || ""} ${patient?.lastName || ""}`.trim() || "Patient", 50, sectionY + 18);
    doc.text(`DOB: ${patient?.dateOfBirth ? new Date(patient.dateOfBirth).toLocaleDateString("en-GB") : "Recorded on file"}`, 50, sectionY + 34);
    doc.text(`Email: ${patient?.email || "—"}`, 50, sectionY + 50);

    doc.fontSize(11).font("Helvetica-Bold").text("Prescribing Clinician", 330, sectionY);
    doc.fontSize(10).font("Helvetica");
    doc.text(`Prescriber: ${doctorInfo.name}`, 330, sectionY + 18);
    doc.text(`GMC Ref No: ${doctorInfo.gmcNumber}`, 330, sectionY + 34);
    doc.text(`Role: Independent Medical Prescriber`, 330, sectionY + 50);

    doc.moveDown(4.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#e2e8f0");
    doc.moveDown(1);

    // Medication Details
    doc.fontSize(12).font("Helvetica-Bold").text("Prescribed Medication & Regimen", 50, doc.y);
    doc.moveDown(0.6);

    const medName = variantInfo
      ? `${variantInfo.productName || ""}${variantInfo.strength ? ` ${variantInfo.strength}` : ""}`
      : treatment?.name || "Prescription Item";

    doc.fontSize(11).font("Helvetica-Bold").text(`Item: ${medName}`);
    if (variantInfo?.packSize) {
      doc.fontSize(10).font("Helvetica").text(`Pack Size: ${variantInfo.packSize}`);
    }
    doc.fontSize(10).font("Helvetica").text(`Quantity: 1 Supply`);
    doc.fontSize(10).font("Helvetica").text(`Directions: Take strictly as instructed during clinical consultation and product leaflet.`);
    doc.moveDown(1.5);

    // Prescriber Declaration
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#e2e8f0");
    doc.moveDown(1);
    doc.fontSize(10).font("Helvetica-Bold").text("Prescriber Declaration & Clinical Signature:");
    doc.fontSize(9).font("Helvetica").text(
      "I confirm that I have evaluated the clinical consultation responses and medical questionnaire. This prescription is issued under the GMC Good Medical Practice regulations for legitimate medical treatment.",
      { width: 495, align: "justify" },
    );
    doc.moveDown(0.5);
    doc.fontSize(9).font("Helvetica-Bold").text(`Digitally Authorized & Signed by: ${doctorInfo.name} (GMC #${doctorInfo.gmcNumber})`);
    doc.text(`Digital Timestamp: ${new Date(rx.issuedAt).toISOString()}`);

    doc.moveDown(2);
    doc.fontSize(8).font("Helvetica").text(
      "Dispensing Notice: This prescription can only be fulfilled by ExcelRx UK Registered Pharmacy. Valid for 6 months from issue date.",
      { align: "center" },
    );
    doc.end();

    const pdfBuffer = await pdfPromise;
    const filename = `rx-${rx.id}.pdf`;

    let key = `private/prescriptions/${filename}`;
    if (this.storageService) {
      const uploadRes = await this.storageService.uploadPrivateFile(
        pdfBuffer,
        filename,
        "application/pdf",
        "prescriptions",
      );
      key = uploadRes.key;
    }

    await db
      .update(prescriptions)
      .set({ pdfUrl: key })
      .where(eq(prescriptions.id, rx.id));

    return key;
  }

  async getPrescriptionPdfUrl(prescriptionId: string, currentUser: JwtPayload) {
    const rx = await this.getById(prescriptionId, currentUser);
    if (!rx) throw new NotFoundException("Prescription not found");

    let key = rx.pdfUrl;
    if (!key) {
      key = await this.generatePrescriptionPdf(prescriptionId);
    }

    const pdfUrl = this.storageService ? await this.storageService.getSignedUrl(key) : key;
    return { pdfUrl, prescriptionId };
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

      // BUG-21: never dispense before the customer has paid. The order is created
      // at checkout with status "payment_pending" and only becomes paid on
      // successful payment — pharmacy must not act on unpaid orders.
      const [linkedOrder] = await tx
        .select({ id: orders.id, status: orders.status })
        .from(orders)
        .where(eq(orders.consultationId, prescription.consultationId))
        .limit(1);

      if (!linkedOrder || !PHARMACY_ELIGIBLE_ORDER_STATUSES.includes(linkedOrder.status)) {
        throw new BadRequestException(
          "Cannot dispense this prescription: the associated order has not been paid yet.",
        );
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
        .where(
          and(
            eq(orders.consultationId, prescription.consultationId),
            // BUG-23: the order is normally "paid" when a pharmacist dispenses
            // ("processing" is never set by the current flow). Update it to
            // "dispensed" from either state so the order status actually advances.
            inArray(orders.status, ["paid", "processing"]),
          ),
        )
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

        // Decrement inventory for POM items only.
        // OTC items were already decremented at payment success — decrementing
        // them again here would cause a double-decrement on mixed-cart orders.
        const allItems = await tx
          .select({
            variantId: orderItems.variantId,
            quantity: orderItems.quantity,
            isPrescriptionOnly: products.isPrescriptionOnly,
          })
          .from(orderItems)
          .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(eq(orderItems.orderId, order.id));

        const pomItems = allItems.filter((i) => i.isPrescriptionOnly);

        for (const item of pomItems) {
          const [result] = await tx
            .update(inventory)
            .set({
              quantity: sql`${inventory.quantity} - ${item.quantity}`,
              reservedQuantity: sql`GREATEST(${inventory.reservedQuantity} - ${item.quantity}, 0)`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(inventory.variantId, item.variantId),
                gte(inventory.quantity, item.quantity),
              ),
            )
            .returning({ id: inventory.id, quantity: inventory.quantity });

          if (!result) {
            throw new BadRequestException(
              `Insufficient stock to dispense variant ${item.variantId}. Please adjust inventory before dispensing.`,
            );
          }

          // Write dispense_deduction movement
          await tx
            .insert(inventoryMovements)
            .values({
              variantId: item.variantId,
              delta: -item.quantity,
              quantityBefore: result.quantity + item.quantity,
              quantityAfter: result.quantity,
              reason: `Dispensed for order ${order.id}`,
              sourceType: "dispense_deduction",
              sourceId: `dispense:${order.id}`,
              actorId: currentUser.sub,
            })
            .onConflictDoNothing();
        }
      }

      return updated;
    });
  }

  private async buildVisibilityConditions(currentUser: JwtPayload) {
    const isFullViewer =
      currentUser.roles.some((role) => role === "SuperAdmin" || role === "Admin" || role === "Support") ||
      (currentUser.permissions?.includes("prescriptions:read") &&
        !currentUser.roles.includes("Doctor") &&
        !currentUser.roles.includes("Pharmacist"));

    if (isFullViewer) {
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
        // BUG-21: pharmacy may only see prescriptions whose linked order has been
        // paid. Combine the assignment check (theirs or unassigned) with the payment
        // requirement using AND, so an unpaid prescription (created at checkout,
        // before payment) never reaches the dispensing queue after doctor approval.
        const pharmacistAssignment = or(
          eq(prescriptions.pharmacistId, pharmacist.id),
          isNull(prescriptions.pharmacistId),
        );
        conditions.push(
          (and(
            pharmacistAssignment,
            exists(
              db
                .select({ id: orders.id })
                .from(orders)
                .where(
                  and(
                    eq(orders.consultationId, prescriptions.consultationId),
                    inArray(orders.status, PHARMACY_ELIGIBLE_ORDER_STATUSES),
                  ),
                ),
            ),
          ) as any),
        );
      }
    }

    return or(...(conditions as any[]));
  }
}
