import { renderEmailLayout } from "../components/EmailLayout";
import { renderEmailButton } from "../components/EmailButton";
import { escapeHtml } from "../utils/escape-html";
import type { RenderedEmail, OrderConfirmationEmailProps } from "../types/email.types";

export function renderOrderConfirmationEmail({ firstName, orderNumber, total, orderUrl }: OrderConfirmationEmailProps): RenderedEmail {
  const safeName = escapeHtml(firstName);
  const greeting = safeName ? `Hi ${safeName},` : "Hello,";
  const safeOrderNumber = escapeHtml(orderNumber);
  const safeTotal = escapeHtml(total);

  const bodyContent = `
    <h2 style="margin-top: 0; color: #001e36; font-size: 20px; font-weight: 800;">Order Confirmed!</h2>
    <p>${greeting}</p>
    <p>Thank you for your order with ExcelRx Pharmacy. Your payment has been processed successfully.</p>
    
    <div style="background-color: #f8fafc; border-radius: 12px; padding: 20px; margin: 24px 0; border: 1px solid #e2e8f0;">
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Order Number:</td>
          <td style="padding: 6px 0; text-align: right; font-weight: 700; color: #001e36; font-family: monospace;">${safeOrderNumber}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Total Paid:</td>
          <td style="padding: 6px 0; text-align: right; font-weight: 800; color: #059669; font-size: 16px;">&pound;${safeTotal}</td>
        </tr>
      </table>
    </div>

    <p>Our registered pharmacy team is now reviewing and preparing your items for secure, discreet dispatch.</p>
    ${renderEmailButton({ href: orderUrl, label: "View My Order", variant: "success" })}
    <p style="color: #64748b; font-size: 13px;">If you have any questions regarding your treatment, you can contact our clinical team directly from your dashboard.</p>
  `;

  return {
    subject: `ExcelRx Order Confirmation — ${orderNumber}`,
    html: renderEmailLayout({ previewText: `Your ExcelRx order ${orderNumber} is confirmed`, bodyContent }),
    text: `${greeting}\n\nThank you for your order ${orderNumber}. Total: £${total}.\n\nYour treatment is being prepared by our registered pharmacy team.\n\nView your order: ${orderUrl}`,
  };
}
