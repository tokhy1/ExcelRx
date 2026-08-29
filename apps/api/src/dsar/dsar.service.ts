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
   * portability). Strips sensitive authentication hashes and internal security metadata.
   */
  async exportUserData(userId: string) {
    const [rawProfile] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    // Sanitize sensitive credentials and auth secrets from GDPR export
    const safeProfile = rawProfile
      ? {
          id: rawProfile.id,
          email: rawProfile.email,
          firstName: rawProfile.firstName,
          lastName: rawProfile.lastName,
          phone: rawProfile.phone,
          dateOfBirth: rawProfile.dateOfBirth,
          emailVerified: rawProfile.emailVerified,
          mfaEnabled: rawProfile.mfaEnabled,
          status: rawProfile.status,
          createdAt: rawProfile.createdAt,
          updatedAt: rawProfile.updatedAt,
        }
      : null;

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
      profile: safeProfile,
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
