import { escapeHtml } from "../utils/escape-html";

export interface EmailButtonProps {
  href: string;
  label: string;
  variant?: "primary" | "danger" | "success";
}

export function renderEmailButton({ href, label, variant = "primary" }: EmailButtonProps): string {
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label);
  const variantClass = variant === "danger" ? "btn btn-red" : variant === "success" ? "btn btn-green" : "btn";

  return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 24px 0;">
  <tr>
    <td align="center">
      <a href="${safeHref}" class="${variantClass}" target="_blank">${safeLabel}</a>
    </td>
  </tr>
</table>`;
}
