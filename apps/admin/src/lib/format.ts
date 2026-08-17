export const LOCALE = "en-GB";

export function formatDate(date: string | Date, options?: Intl.DateTimeFormatOptions): string {
  return new Date(date).toLocaleDateString(LOCALE, options);
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString(LOCALE);
}
