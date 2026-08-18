declare module "sanitize-html" {
  interface SanitizeHtmlOptions {
    allowedTags?: string[];
    allowedAttributes?: Record<string, string[]>;
    allowedSchemes?: string[];
  }

  export default function sanitizeHtml(html: string, options?: SanitizeHtmlOptions): string;
}
