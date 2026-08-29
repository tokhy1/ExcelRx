export const DEFAULT_LOCALE = "en-GB";

/**
 * Formats a numeric amount or numeric string into a localized currency string.
 * Defaults to GBP ('GBP', 'en-GB', symbol '£').
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string = "GBP",
  locale: string = DEFAULT_LOCALE,
): string {
  if (amount === null || amount === undefined || amount === "") {
    return "£0.00";
  }

  const numericValue = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(numericValue)) {
    return "£0.00";
  }

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericValue);
  } catch {
    return `£${numericValue.toFixed(2)}`;
  }
}

/**
 * Formats a date or ISO string into a localized UK date string (e.g. 15 Feb 2026).
 */
export function formatDate(
  date: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";
  const defaultOptions: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
  };
  return d.toLocaleDateString(DEFAULT_LOCALE, defaultOptions);
}

/**
 * Formats a date or ISO string into a localized UK date & time string (e.g. 15 Feb 2026, 14:30).
 */
export function formatDateTime(
  date: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";
  const defaultOptions: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  };
  return d.toLocaleString(DEFAULT_LOCALE, defaultOptions);
}

/**
 * Formats a UK postcode to standard uppercase with space (e.g. CF23 8RS).
 */
export function formatUkPostcode(postcode: string | null | undefined): string {
  if (!postcode) return "";
  const cleaned = postcode.replace(/\s+/g, "").toUpperCase();
  if (cleaned.length < 5) return cleaned;
  const outward = cleaned.slice(0, -3);
  const inward = cleaned.slice(-3);
  return `${outward} ${inward}`;
}

/**
 * Formats a UK phone number for clean display.
 */
export function formatUkPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const cleaned = phone.replace(/[\s()-]/g, "");
  if (cleaned.startsWith("+44") && cleaned.length === 13) {
    return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 7)} ${cleaned.slice(7)}`;
  }
  if (cleaned.startsWith("0") && cleaned.length === 11) {
    return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
  }
  return phone;
}
