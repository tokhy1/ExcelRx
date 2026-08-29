import { renderEmailLayout } from "../components/EmailLayout";
import { escapeHtml } from "../utils/escape-html";
import type { RenderedEmail, AccountLockoutEmailProps } from "../types/email.types";

export function renderAccountLockoutEmail({ firstName }: AccountLockoutEmailProps): RenderedEmail {
  const safeName = escapeHtml(firstName);
  const greeting = safeName ? `Hi ${safeName},` : "Hello,";

  const bodyContent = `
    <h2 style="margin-top: 0; color: #001e36; font-size: 20px; font-weight: 800;">Account temporarily locked</h2>
    <p>${greeting}</p>
    <p>We have temporarily locked your ExcelRx account after several consecutive failed sign-in attempts for your security.</p>
    <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px 16px; margin: 20px 0; border-radius: 4px;">
      <p style="margin: 0; color: #92400e; font-size: 13px;">You can attempt to sign in again in 15 minutes. If you forgot your password, please request a password reset.</p>
    </div>
    <p style="color: #64748b; font-size: 13px;">If you were not attempting to sign in, we recommend resetting your password immediately.</p>
  `;

  return {
    subject: "Your ExcelRx account has been temporarily locked",
    html: renderEmailLayout({ previewText: "Security Notice: Your ExcelRx account is temporarily locked", bodyContent }),
    text: `${greeting}\n\nWe've temporarily locked your account after several failed sign-in attempts. Please try again in 15 minutes. If this wasn't you, please reset your password.`,
  };
}
