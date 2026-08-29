import { renderEmailLayout } from "../components/EmailLayout";
import { renderEmailButton } from "../components/EmailButton";
import { escapeHtml } from "../utils/escape-html";
import type { RenderedEmail, WaitlistVerificationEmailProps } from "../types/email.types";

export function renderWaitlistVerificationEmail({ verifyUrl }: WaitlistVerificationEmailProps): RenderedEmail {
  const bodyContent = `
    <h2 style="margin-top: 0; color: #001e36; font-size: 20px; font-weight: 800;">Welcome to the ExcelRx Waitlist!</h2>
    <p>Thank you for your interest in ExcelRx. Please confirm your email address to secure your priority spot on our waitlist:</p>
    ${renderEmailButton({ href: verifyUrl, label: "Confirm Waitlist Spot", variant: "primary" })}
    <p style="color: #64748b; font-size: 13px;">We will notify you as soon as early access treatments become available in your area.</p>
    <p style="color: #94a3b8; font-size: 12px; word-break: break-all;">Or copy this URL: ${escapeHtml(verifyUrl)}</p>
  `;

  return {
    subject: "Verify your ExcelRx Waitlist Email",
    html: renderEmailLayout({ previewText: "Confirm your spot on the ExcelRx waitlist", bodyContent }),
    text: `Welcome to the ExcelRx Waitlist!\n\nPlease verify your email to secure your spot:\n${verifyUrl}`,
  };
}
