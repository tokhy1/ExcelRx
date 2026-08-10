import { Injectable, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as nodemailer from "nodemailer";

/**
 * Tiny HTML-escaper for user-provided strings interpolated into email HTML.
 * Defends against reflected-HTML-injection in transactional emails (audit B18):
 * a firstName of `<script>...` would otherwise land raw in the email body.
 * Most email clients strip <script> tags, but CSS exfiltration / form
 * hijacking / content-spoofing are real attack vectors in HTML mail.
 *
 * Escape order matters: `&` first (so we don't double-escape the entities we
 * introduce), then `<`, `>`, `"`, `'` — matching OWASP's recommended set.
 */
function escapeHtml(input: string | null | undefined): string {
  if (input == null) return "";
  // Replace the characters OWASP recommends escaping in HTML context.
  // We use String.fromCharCode to avoid putting literal HTML entities in
  // the source (which can be mangled by some editors / grep tools).
  const AMP = String.fromCharCode(38);   // &
  const LT = String.fromCharCode(60);    // <
  const GT = String.fromCharCode(62);    // >
  const QUOT = String.fromCharCode(34);   // "
  const APOS = String.fromCharCode(39);   // '
  return input
    .replace(/&/g, AMP + "amp;")
    .replace(/</g, LT + "lt;")
    .replace(/>/g, GT + "gt;")
    .replace(/"/g, QUOT + "quot;")
    .replace(/'/g, APOS + "#39;");
}

@Injectable()
export class EmailService implements OnModuleInit {
  private transporter!: nodemailer.Transporter;
  private readonly frontendUrl: string;
  private readonly smtpFrom: string;

  constructor(private readonly config: ConfigService) {
    // Read once at construction; ConfigService is the validated env source.
    this.frontendUrl = config.getOrThrow<string>("FRONTEND_URL");
    this.smtpFrom = config.getOrThrow<string>("SMTP_FROM");
  }

  onModuleInit() {
    const host = this.config.get<string>("SMTP_HOST") ?? "localhost";
    const port = this.config.get<number>("SMTP_PORT") ?? 1025;
    const user = this.config.get<string>("SMTP_USER") ?? "";
    const pass = this.config.get<string>("SMTP_PASS") ?? "";

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: false,
      auth: user ? { user, pass } : undefined,
    });
  }

  /**
   * Send the post-registration "verify your email" link.
   *
   * `firstName` is HTML-escaped before interpolation (audit B18).
   */
  async sendVerificationEmail(
    email: string,
    token: string,
    firstName?: string | null,
  ): Promise<void> {
    const verifyUrl = `${this.frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const safeName = escapeHtml(firstName);

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject: "Verify your ExcelRx account",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Welcome to ExcelRx${safeName ? ` ${safeName}` : ""}!</h2>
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
      text: `Welcome to ExcelRx${firstName ? ` ${firstName}` : ""}!\n\nVerify your email: ${verifyUrl}\n\nThis link expires in 24 hours.`,
    });
  }

  /**
   * Sent when a duplicate registration is detected. Tells the user they already
   * have an account and can login/reset password — no verification token.
   */
  async sendDuplicateRegistrationEmail(
    email: string,
    firstName?: string | null,
  ): Promise<void> {
    const safeName = escapeHtml(firstName);
    const loginUrl = `${this.frontendUrl}/login`;
    const forgotUrl = `${this.frontendUrl}/forgot-password`;

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject: "Your ExcelRx account already exists",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>You already have an account${safeName ? `, ${safeName}` : ""}</h2>
          <p>Someone (hopefully you!) tried to register with this email address, but an account already exists.</p>
          <p style="margin: 24px 0;">
            <a href="${loginUrl}"
               style="background-color: #0066cc; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Sign In Instead
            </a>
          </p>
          <p style="color: #666; font-size: 14px;">
            If you forgot your password, you can <a href="${forgotUrl}" style="color: #0066cc;">reset it here</a>.
          </p>
        </div>
      `,
      text: `You already have an account at ExcelRx.\n\nSign in: ${loginUrl}\nReset password: ${forgotUrl}\n\nIf this wasn't you, ignore this email.`,
    });
  }

  /**
   * Send the password-reset link.
   *
   * `firstName` is HTML-escaped before interpolation (audit B18).
   */
  async sendPasswordResetEmail(
    email: string,
    token: string,
    firstName?: string | null,
  ): Promise<void> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const safeName = escapeHtml(firstName);

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject: "Reset your ExcelRx password",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Password Reset Request</h2>
          <p>Hi${safeName ? ` ${safeName}` : ""},</p>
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
      text: `Hi${firstName ? ` ${firstName}` : ""},\n\nReset your password: ${resetUrl}\n\nThis link expires in 1 hour.`,
    });
  }

  /**
   * New-device notification (audit B10). Sent on login from an unrecognized
   * device fingerprint. The email deliberately does NOT include the IP crowd
   * prefix — just a coarse "we noticed a new device signed in" callout.
   */
  async sendNewDeviceEmail(
    email: string,
    firstName?: string | null,
  ): Promise<void> {
    const safeName = escapeHtml(firstName);
    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject: "New device signed in to your ExcelRx account",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>New device sign-in</h2>
          <p>Hi${safeName ? ` ${safeName}` : ""},</p>
          <p>We noticed a new device signed in to your ExcelRx account just now. If this was you, no action is needed.</p>
          <p style="color: #666; font-size: 14px;">
            If you don't recognise this sign-in, please reset your password immediately and contact support.
          </p>
        </div>
      `,
      text: `Hi${firstName ? ` ${firstName}` : ""},\n\nWe noticed a new device signed in to your ExcelRx account just now. If this was you, no action is needed. If not, please reset your password and contact support.`,
    });
  }

  /**
   * Account-suspension / lockout notification (audit B5). Sent when a user
   * has been locked out after repeated failed logins. NOT sent on every
   * failed attempt — only once per lockout, on threshold crossing.
   */
  async sendAccountLockoutEmail(email: string, firstName?: string | null): Promise<void> {
    const safeName = escapeHtml(firstName);
    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject: "Your ExcelRx account has been temporarily locked",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Account temporarily locked</h2>
          <p>Hi${safeName ? ` ${safeName}` : ""},</p>
          <p>We've temporarily locked your account after several failed sign-in attempts. Please try again in a few minutes.</p>
          <p style="color: #666; font-size: 14px;">If this wasn't you, please reset your password as soon as possible.</p>
        </div>
      `,
      text: `Hi${firstName ? ` ${firstName}` : ""},\n\nWe've temporarily locked your account after several failed sign-in attempts. Please try again in a few minutes. If this wasn't you, please reset your password.`,
    });
  }

  async sendOrderConfirmationEmail(
    email: string,
    orderNumber: string,
    total: string,
    firstName?: string | null,
  ): Promise<void> {
    const safeName = escapeHtml(firstName);
    const orderUrl = `${this.frontendUrl}/account`;

    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject: `ExcelRx Order Confirmation — ${orderNumber}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Order Confirmed!</h2>
          <p>Hi${safeName ? ` ${safeName}` : ""},</p>
          <p>Thank you for your order. Your payment has been processed successfully.</p>
          <div style="background-color: #f8f8f8; border-radius: 8px; padding: 16px; margin: 24px 0;">
            <p style="margin: 0 0 8px 0;"><strong>Order Number:</strong> ${escapeHtml(orderNumber)}</p>
            <p style="margin: 0;"><strong>Total:</strong> &pound;${escapeHtml(total)}</p>
          </div>
          <p>Your treatment is now being prepared by our pharmacists and will be dispatched shortly.</p>
          <p style="margin: 24px 0;">
            <a href="${orderUrl}"
               style="background-color: #1a5c3a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              View My Order
            </a>
          </p>
          <p style="color: #666; font-size: 14px;">
            If you have any questions about your order, please contact our support team.
          </p>
        </div>
      `,
      text: `Order Confirmed!\n\nHi${firstName ? ` ${firstName}` : ""},\n\nThank you for your order ${orderNumber}. Total: £${total}.\n\nYour treatment is being prepared and will be dispatched shortly.\n\nView your order: ${orderUrl}`,
    });
  }

  async sendWaitlistVerificationEmail(email: string, token: string): Promise<void> {
    const verifyUrl = `${this.frontendUrl}/waitlist-verify?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
    await this.transporter.sendMail({
      from: this.smtpFrom,
      to: email,
      subject: "Verify your ExcelRx Waitlist Email",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Welcome to the ExcelRx Waitlist!</h2>
          <p>Please verify your email address to secure your spot:</p>
          <p style="margin: 24px 0;">
            <a href="${verifyUrl}"
               style="background-color: #00f2fe; color: #001e36; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              Verify Email Address
            </a>
          </p>
        </div>
      `,
      text: `Welcome to the ExcelRx Waitlist!\n\nVerify your email: ${verifyUrl}`,
    });
  }
}
