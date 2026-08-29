import { renderEmailLayout } from "../components/EmailLayout";
import { escapeHtml } from "../utils/escape-html";
import type { RenderedEmail, NewDeviceEmailProps } from "../types/email.types";

export function renderNewDeviceEmail({ firstName }: NewDeviceEmailProps): RenderedEmail {
  const safeName = escapeHtml(firstName);
  const greeting = safeName ? `Hi ${safeName},` : "Hello,";

  const bodyContent = `
    <h2 style="margin-top: 0; color: #001e36; font-size: 20px; font-weight: 800;">New device sign-in detected</h2>
    <p>${greeting}</p>
    <p>We noticed a sign-in to your ExcelRx account from a new device or browser. If this was you, no action is needed.</p>
    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 12px 16px; margin: 20px 0; border-radius: 4px;">
      <p style="margin: 0; color: #991b1b; font-size: 13px;">If you do not recognise this sign-in, please reset your password immediately and contact our clinical support team.</p>
    </div>
  `;

  return {
    subject: "New device signed in to your ExcelRx account",
    html: renderEmailLayout({ previewText: "New sign-in detected on your ExcelRx account", bodyContent }),
    text: `${greeting}\n\nWe noticed a new device signed in to your ExcelRx account. If this was you, no action is needed. If not, please reset your password immediately.`,
  };
}
