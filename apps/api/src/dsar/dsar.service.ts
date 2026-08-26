import { Injectable } from "@nestjs/common";
import * as crypto from "node:crypto";
import { db } from "@excelrx/database";
import {
  users,
  userAddresses,
  orders,
  consultations,
  medicalHistory,
  supportTickets,
  dsarRequests,
} from "@excelrx/database";
import { eq } from "drizzle-orm";

@Injectable()
export class DsarService {
  /**
   * Aggregate all personal data we hold for a user (GDPR Article 15 / data
   * portability). Reads existing tables; no new table required.
   */
  async exportUserData(userId: string) {
    const [profile] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const [addresses, userOrders, userConsultations, medical, tickets] =
      await Promise.all([
        db.select().from(userAddresses).where(eq(userAddresses.userId, userId)),
        db.select().from(orders).where(eq(orders.userId, userId)),
        db
          .select()
          .from(consultations)
          .where(eq(consultations.patientId, userId)),
        db.select().from(medicalHistory).where(eq(medicalHistory.userId, userId)),
        db.select().from(supportTickets).where(eq(supportTickets.userId, userId)),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      profile,
      addresses,
      orders: userOrders,
      consultations: userConsultations,
      medicalHistory: medical,
      supportTickets: tickets,
    };
  }

  /**
   * Record a Data Subject Access Request (erasure, rectification, etc.).
   * Returns the created row; resolution is handled by an admin workflow.
   */
  async createRequest(userId: string, type: string, notes?: string) {
    const [row] = await db
      .insert(dsarRequests)
      .values({
        id: crypto.randomUUID(),
        userId,
        type,
        notes: notes ?? null,
        status: "pending",
      })
      .returning();

    return row;
  }
}
