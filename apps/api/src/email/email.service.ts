import { Injectable, OnModuleInit, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as nodemailer from "nodemailer";
import {
  renderVerificationEmail,
  renderDuplicateRegistrationEmail,
  renderPasswordResetEmail,
  renderNewDeviceEmail,
  renderAccountLockoutEmail,
  renderOrderConfirmationEmail,
  renderWaitlistVerificationEmail,
} from "@excelrx/email";

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private transporter!: nodemailer.Transporter;
  private readonly frontendUrl: string;
  private readonly smtpFrom: string;

  constructor(private readonly config: ConfigService) {
    this.frontendUrl = config.getOrThrow<string>("FRONTEND_URL");
    this.smtpFrom = config.getOrThrow<string>("SMTP_FROM");
  }

  onModuleInit() {
    const host = this.config.get<string>("SMTP_HOST") ?? "localhost";
    const port = this.config.get<number>("SMTP_PORT") ?? 1025;
    const user = this.config.get<string>("SMTP_USER") ?? "";
    const pass = this.config.get<string>("SMTP_PASS") ?? "";
    const isSecure = port === 465 || this.config.get<string>("SMTP_SECURE") === "true";

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: isSecure,
      auth: user ? { user, pass } : undefined,
    });
  }

  async sendVerificationEmail(
    email: string,
    token: string,
    firstName?: string | null,
  ): Promise<void> {
    const verifyUrl = `${this.frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const { subject, html, text } = renderVerificationEmail({ firstName, verifyUrl });

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject,
      html,
      text,
    });
  }

  async sendDuplicateRegistrationEmail(
    email: string,
    firstName?: string | null,
  ): Promise<void> {
    const loginUrl = `${this.frontendUrl}/login`;
    const forgotUrl = `${this.frontendUrl}/forgot-password`;
    const { subject, html, text } = renderDuplicateRegistrationEmail({ firstName, loginUrl, forgotUrl });

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject,
      html,
      text,
    });
  }

  async sendPasswordResetEmail(
    email: string,
    token: string,
    firstName?: string | null,
  ): Promise<void> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const { subject, html, text } = renderPasswordResetEmail({ firstName, resetUrl });

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject,
      html,
      text,
    });
  }

  async sendNewDeviceEmail(
    email: string,
    firstName?: string | null,
  ): Promise<void> {
    const { subject, html, text } = renderNewDeviceEmail({ firstName });

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject,
      html,
      text,
    });
  }

  async sendAccountLockoutEmail(
    email: string,
    firstName?: string | null,
  ): Promise<void> {
    const { subject, html, text } = renderAccountLockoutEmail({ firstName });

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject,
      html,
      text,
    });
  }

  async sendOrderConfirmationEmail(
    email: string,
    orderNumber: string,
    total: string,
    firstName?: string | null,
  ): Promise<void> {
    const orderUrl = `${this.frontendUrl}/account`;
    const { subject, html, text } = renderOrderConfirmationEmail({
      firstName,
      orderNumber,
      total,
      orderUrl,
    });

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject,
      html,
      text,
    });
  }

  async sendWaitlistVerificationEmail(email: string, token: string): Promise<void> {
    const verifyUrl = `${this.frontendUrl}/waitlist-verify?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
    const { subject, html, text } = renderWaitlistVerificationEmail({ verifyUrl });

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject,
      html,
      text,
    });
  }
}
