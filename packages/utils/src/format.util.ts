/**
 * Formats a numeric amount or numeric string into a localized currency string.
 * Defaults to GBP ('GBP', 'en-GB', symbol '£').
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string = "GBP",
  locale: string = "en-GB"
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
