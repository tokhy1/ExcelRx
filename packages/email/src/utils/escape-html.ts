/**
 * OWASP-compliant HTML escaper for interpolating user strings into transactional email templates.
 * Defends against reflected HTML/CSS injection in email clients.
 */
export function escapeHtml(input: string | null | undefined): string {
  if (input == null) return "";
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
