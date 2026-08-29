import { renderEmailLayout } from "../components/EmailLayout";
import { renderEmailButton } from "../components/EmailButton";
import { escapeHtml } from "../utils/escape-html";
import type { RenderedEmail, PasswordResetEmailProps } from "../types/email.types";

export function renderPasswordResetEmail({ firstName, resetUrl }: PasswordResetEmailProps): RenderedEmail {
  const safeName = escapeHtml(firstName);
  const greeting = safeName ? `Hi ${safeName},` : "Hello,";

  const bodyContent = `
    <h2 style="margin-top: 0; color: #001e36; font-size: 20px; font-weight: 800;">Password Reset Request</h2>
    <p>${greeting}</p>
    <p>We received a request to reset your password for your ExcelRx account. Click the button below to set a new password:</p>
    ${renderEmailButton({ href: resetUrl, label: "Reset Password", variant: "danger" })}
    <p style="color: #64748b; font-size: 13px;">This reset link expires in 1 hour. If you did not request a password reset, please ignore this email and ensure your account credentials are secure.</p>
    <p style="color: #94a3b8; font-size: 12px; word-break: break-all;">Or copy and paste this link: ${escapeHtml(resetUrl)}</p>
  `;

  return {
    subject: "Reset your ExcelRx password",
    html: renderEmailLayout({ previewText: "Password reset request for ExcelRx", bodyContent }),
    text: `${greeting}\n\nReset your ExcelRx password:\n${resetUrl}\n\nThis link expires in 1 hour. If you did not request this, please ignore this message.`,
  };
}
