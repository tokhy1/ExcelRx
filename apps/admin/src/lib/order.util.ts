export const VALID_ORDER_TRANSITIONS: Record<string, string[]> = {
  payment_pending: ["paid", "cancelled", "payment_failed"],
  payment_failed: ["payment_pending", "cancelled"],
  paid: ["processing", "refunded", "partially_refunded"],
  processing: ["dispensed", "refunded", "partially_refunded"],
  partially_refunded: ["refunded", "processing"],
  dispensed: ["shipped"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
  refunded: [],
};

export const ORDER_STATUS_COLORS: Record<string, string> = {
  payment_pending: "bg-yellow-100 text-yellow-800",
  paid: "bg-green-100 text-green-800",
  processing: "bg-blue-100 text-blue-800",
  dispensed: "bg-purple-100 text-purple-800",
  shipped: "bg-indigo-100 text-indigo-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-800",
  refunded: "bg-gray-100 text-gray-800",
  payment_failed: "bg-orange-100 text-orange-800",
  partially_refunded: "bg-pink-100 text-pink-800",
  default: "bg-gray-100 text-gray-800",
};

export function formatCurrency(amount: string | number, currency: string = "GBP"): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: currency,
  }).format(num);
}
