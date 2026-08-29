import { renderEmailLayout } from "../components/EmailLayout";
import { renderEmailButton } from "../components/EmailButton";
import { escapeHtml } from "../utils/escape-html";
import type { RenderedEmail, DuplicateRegistrationEmailProps } from "../types/email.types";

export function renderDuplicateRegistrationEmail({ firstName, loginUrl, forgotUrl }: DuplicateRegistrationEmailProps): RenderedEmail {
  const safeName = escapeHtml(firstName);
  const greeting = safeName ? `Hi ${safeName},` : "Hello,";

  const bodyContent = `
    <h2 style="margin-top: 0; color: #001e36; font-size: 20px; font-weight: 800;">You already have an ExcelRx account</h2>
    <p>${greeting}</p>
    <p>Someone (hopefully you!) tried to register with this email address, but an account already exists on ExcelRx.</p>
    ${renderEmailButton({ href: loginUrl, label: "Sign In to Your Account", variant: "primary" })}
    <p style="color: #64748b; font-size: 13px;">If you forgot your password, you can <a href="${escapeHtml(forgotUrl)}" style="color: #0284c7; font-weight: 600;">reset your password here</a>.</p>
    <p style="color: #64748b; font-size: 13px;">If this wasn't you, you can safely ignore this message.</p>
  `;

  return {
    subject: "Your ExcelRx account already exists",
    html: renderEmailLayout({ previewText: "An account with this email already exists on ExcelRx", bodyContent }),
    text: `${greeting}\n\nYou already have an account at ExcelRx.\n\nSign in: ${loginUrl}\nReset password: ${forgotUrl}\n\nIf this wasn't you, ignore this email.`,
  };
}
