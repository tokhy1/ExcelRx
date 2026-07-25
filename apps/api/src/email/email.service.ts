import { Injectable, OnModuleInit } from "@nestjs/common";
import * as nodemailer from "nodemailer";

@Injectable()
export class EmailService implements OnModuleInit {
  private transporter!: nodemailer.Transporter;

  onModuleInit() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "localhost",
      port: Number(process.env.SMTP_PORT) || 1025,
      secure: false,
      auth:
        process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
    });
  }

  async sendVerificationEmail(
    email: string,
    token: string,
    firstName?: string | null,
  ): Promise<void> {
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const verifyUrl = `${frontendUrl}/auth/verify-email?token=${token}`;
    const name = firstName ? ` ${firstName}` : "";

    await this.transporter.sendMail({
      from: process.env.SMTP_FROM || "noreply@excelrx.com",
      to: email,
      subject: "Verify your ExcelRx account",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Welcome to ExcelRx${name}!</h2>
          <p>Please verify your email address by clicking the link below:</p>
          <p style="margin: 24px 0;">
            <a href="${verifyUrl}"
               style="background-color: #0066cc; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Verify Email Address
            </a>
          </p>
          <p style="color: #666; font-size: 14px;">
            This link expires in 24 hours. If you did not create an account, please ignore this email.
          </p>
          <p style="color: #666; font-size: 14px;">
            Or copy this URL: ${verifyUrl}
          </p>
        </div>
      `,
      text: `Welcome to ExcelRx${name}!\n\nVerify your email: ${verifyUrl}\n\nThis link expires in 24 hours.`,
    });
  }

  async sendPasswordResetEmail(
    email: string,
    token: string,
    firstName?: string | null,
  ): Promise<void> {
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const resetUrl = `${frontendUrl}/auth/reset-password?token=${token}`;
    const name = firstName ? ` ${firstName}` : "";

    await this.transporter.sendMail({
      from: process.env.SMTP_FROM || "noreply@excelrx.com",
      to: email,
      subject: "Reset your ExcelRx password",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Password Reset Request</h2>
          <p>Hi${name},</p>
          <p>We received a request to reset your password. Click the link below to set a new password:</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}"
               style="background-color: #cc0000; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Reset Password
            </a>
          </p>
          <p style="color: #666; font-size: 14px;">
            This link expires in 1 hour. If you did not request a password reset, please ignore this email.
          </p>
          <p style="color: #666; font-size: 14px;">
            Or copy this URL: ${resetUrl}
          </p>
        </div>
      `,
      text: `Hi${name},\n\nReset your password: ${resetUrl}\n\nThis link expires in 1 hour.`,
    });
  }
}
