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
        throw new BadRequestException("Email is already on the waitlist.");
      }
      // If pending, resend the email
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
    // Generate a simple verification token (stateless for now, could just hash the email with a secret)
    // For local dev waitlist, we can use a basic HMAC of the email
    const secret = process.env.MFA_SECRET || "dev-secret-key"; 
    const token = crypto.createHmac("sha256", secret).update(email).digest("hex");
    
    await this.emailService.sendWaitlistVerificationEmail(email, token);
  }

  async confirmEmail(email: string, token: string): Promise<boolean> {
    const secret = process.env.MFA_SECRET || "dev-secret-key"; 
    const expectedToken = crypto.createHmac("sha256", secret).update(email).digest("hex");

    if (token !== expectedToken) {
      throw new BadRequestException("Invalid verification token.");
    }

    const existing = await db.query.waitlistEmails.findFirst({
      where: eq(schema.waitlistEmails.email, email),
    });

    if (!existing) {
      throw new BadRequestException("Email not found on waitlist.");
    }

    if (existing.status === "verified") {
      return true; // Already verified
    }

    await db.update(schema.waitlistEmails)
      .set({ status: "verified", verifiedAt: new Date() })
      .where(eq(schema.waitlistEmails.email, email));

    return true;
  }
}
