import { renderEmailLayout } from "../components/EmailLayout";
import { renderEmailButton } from "../components/EmailButton";
import { escapeHtml } from "../utils/escape-html";
import type { RenderedEmail, VerificationEmailProps } from "../types/email.types";

export function renderVerificationEmail({ firstName, verifyUrl }: VerificationEmailProps): RenderedEmail {
  const safeName = escapeHtml(firstName);
  const greeting = safeName ? `Hi ${safeName},` : "Hello,";

  const bodyContent = `
    <h2 style="margin-top: 0; color: #001e36; font-size: 20px; font-weight: 800;">Verify your ExcelRx account</h2>
    <p>${greeting}</p>
    <p>Thank you for creating an account with ExcelRx. To verify your email address and access your clinical consultations and orders, please click the button below:</p>
    ${renderEmailButton({ href: verifyUrl, label: "Verify Email Address", variant: "primary" })}
    <p style="color: #64748b; font-size: 13px;">This verification link expires in 24 hours. If you did not create an ExcelRx account, you can safely ignore this email.</p>
    <p style="color: #94a3b8; font-size: 12px; word-break: break-all;">Or copy and paste this link: ${escapeHtml(verifyUrl)}</p>
  `;

  return {
    subject: "Verify your ExcelRx account",
    html: renderEmailLayout({ previewText: "Please verify your email address for ExcelRx", bodyContent }),
    text: `${greeting}\n\nPlease verify your ExcelRx email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
  };
}
