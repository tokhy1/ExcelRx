import { escapeHtml } from "../utils/escape-html";

export interface EmailLayoutProps {
  previewText?: string;
  bodyContent: string;
}

export function renderEmailLayout({ previewText, bodyContent }: EmailLayoutProps): string {
  const safePreview = previewText ? escapeHtml(previewText) : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ExcelRx</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; }
    .container { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; }
    .header { background: #001e36; padding: 24px 32px; text-align: left; }
    .logo { font-size: 22px; font-weight: 800; color: #ffffff; text-decoration: none; letter-spacing: -0.5px; }
    .logo-accent { color: #00f2fe; }
    .body { padding: 32px; font-size: 15px; line-height: 1.6; color: #334155; }
    .footer { background: #f8fafc; padding: 24px 32px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.5; }
    .footer strong { color: #334155; }
    .btn { display: inline-block; background-color: #001e36; color: #ffffff !important; padding: 12px 28px; font-size: 14px; font-weight: 700; text-decoration: none; border-radius: 10px; margin: 20px 0; }
    .btn-red { background-color: #dc2626; }
    .btn-green { background-color: #059669; }
    .badge { display: inline-block; background: #e0f2fe; color: #0369a1; padding: 4px 10px; font-size: 12px; font-weight: 700; border-radius: 6px; }
  </style>
</head>
<body>
  ${safePreview ? `<div style="display:none;font-size:1px;color:#333333;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">${safePreview}</div>` : ""}
  <div class="container">
    <div class="header">
      <a href="https://excelrx.co.uk" class="logo">Excel<span class="logo-accent">Rx</span></a>
    </div>
    <div class="body">
      ${bodyContent}
    </div>
    <div class="footer">
      <p style="margin: 0 0 8px 0;"><strong>Excel Rx Online Pharmacy</strong> &bull; Registered in Wales (Co. 16920757)</p>
      <p style="margin: 0 0 8px 0;">GPhC Registered Premises: 9013248 &bull; HIW Regulated: HIW/01433RM</p>
      <p style="margin: 0;">Dispensary: Oak Tree Court, Mulberry Drive, Cardiff Gate Business Park, Cardiff, CF23 8RS</p>
    </div>
  </div>
</body>
</html>`;
}
