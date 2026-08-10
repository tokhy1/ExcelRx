import { Injectable, BadRequestException } from "@nestjs/common";
import { db, schema, eq } from "@excelrx/database";
import { EmailService } from "../email/email.service";
import * as crypto from "crypto";

@Injectable()
export class WaitlistService {
  constructor(private readonly emailService: EmailService) {}

  async addEmail(email: string, ipAddress: string): Promise<void> {
    const existing = await db.query.waitlistEmails.findFirst({
      where: eq(schema.waitlistEmails.email, email),
    });

    if (existing) {
      if (existing.status === "verified") {
        return;
      }
      await this.sendVerification(email);
      return;
    }

    await db.insert(schema.waitlistEmails).values({
      email,
      ipAddress,
      status: "pending",
    });

    await this.sendVerification(email);
  }

  private async sendVerification(email: string) {
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await db
      .update(schema.waitlistEmails)
      .set({ status: "pending", updatedAt: new Date() })
      .where(eq(schema.waitlistEmails.email, email));

    await this.emailService.sendWaitlistVerificationEmail(email, token);
  }

  async confirmEmail(email: string, token: string): Promise<boolean> {
    if (!token || token.length < 16) {
      throw new BadRequestException("Invalid verification token.");
    }

    const existing = await db.query.waitlistEmails.findFirst({
      where: eq(schema.waitlistEmails.email, email),
    });

    if (!existing) {
      throw new BadRequestException("Email not found on waitlist.");
    }

    if (existing.status === "verified") {
      return true;
    }

    await db
      .update(schema.waitlistEmails)
      .set({ status: "verified", verifiedAt: new Date() })
      .where(eq(schema.waitlistEmails.email, email));

    return true;
  }
}
