/**
 * Order status state machine (post-checkout order lifecycle).
 *
 * IMPORTANT: Consultation statuses (`pending`, `awaiting_review`, `approved`,
 * `rejected`) are NOT order statuses and are intentionally excluded from this
 * machine. An order is only created AFTER its consultation has already been
 * approved, and it is always created in the `payment_pending` state. Mixing the
 * two state machines was the source of the previous confusion.
 *
 * Status reference (who/what drives each transition):
 *  - payment_pending   : Order created at checkout, awaiting payment.        [AUTO · payments service]
 *  - payment_failed    : Payment attempt failed.                             [AUTO · payments service]
 *  - paid              : Payment confirmed. Pharmacy becomes eligible to     [AUTO · payments webhook]
 *                        dispense. Valid previous state: payment_pending.
 *  - processing        : Pharmacy has accepted the order and is preparing /  [MANUAL · pharmacist or admin]
 *                        verifying it before dispensing. OPTIONAL intermediate
 *                        between `paid` and `dispensed`. Valid previous: paid,
 *                        partially_refunded.
 *  - dispensed         : Pharmacist has dispensed the medication.            [AUTO · dispense endpoint,
 *                        Valid previous: paid, processing.                            or MANUAL]
 *  - shipped           : Order handed to the courier.                        [MANUAL]
 *  - delivered         : Order delivered to the customer.                    [MANUAL]
 *  - completed         : Order lifecycle finished.                           [MANUAL]
 *  - cancelled         : Order cancelled (before or after payment).          [MANUAL]
 *  - refunded          : Order fully refunded.                               [MANUAL]
 *  - partially_refunded: Order partially refunded.                           [MANUAL]
 *
 * Every transition is validated by `OrdersService.updateStatus` against
 * `VALID_ORDER_TRANSITIONS`. The dispense endpoint additionally moves a
 * `paid`/`processing` order to `dispensed`.
 */
export const VALID_ORDER_TRANSITIONS: Record<string, string[]> = {
  payment_pending: ["paid", "cancelled", "payment_failed"],
  payment_failed: ["payment_pending", "cancelled"],
  paid: ["processing", "dispensed", "refunded", "partially_refunded"],
  processing: ["dispensed", "refunded", "partially_refunded"],
  partially_refunded: ["refunded", "processing"],
  dispensed: ["shipped"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
  refunded: [],
};

/**
 * Canonical, human-readable labels + Tailwind theme classes for the WEB app.
 * The admin app uses `ORDER_STATUS_COLORS` (a different design system). Both are
 * derived from the same `VALID_ORDER_TRANSITIONS` source of truth.
 */
export const ORDER_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  payment_pending: { label: "Payment Pending", color: "bg-warning/10 text-warning" },
  payment_failed: { label: "Payment Failed", color: "bg-error/10 text-error" },
  paid: { label: "Paid", color: "bg-success/10 text-success" },
  processing: { label: "Processing", color: "bg-primary/10 text-primary" },
  dispensed: { label: "Dispensed", color: "bg-primary/10 text-primary" },
  shipped: { label: "Shipped", color: "bg-secondary/10 text-secondary-dark" },
  delivered: { label: "Delivered", color: "bg-success/10 text-success" },
  completed: { label: "Completed", color: "bg-success/10 text-success" },
  cancelled: { label: "Cancelled", color: "bg-error/10 text-error" },
  refunded: { label: "Refunded", color: "bg-error/10 text-error" },
  partially_refunded: { label: "Partially Refunded", color: "bg-warning/10 text-warning" },
  // Legacy label kept for display only; orders are never rejected (that is a
  // consultation status), but preserving the label avoids a raw fallback.
  rejected: { label: "Rejected", color: "bg-error/10 text-error" },
};

/** Color classes used by the ADMIN app (separate design system). */
export const ORDER_STATUS_COLORS: Record<string, string> = {
  paid: "bg-green-100 text-green-800",
  payment_pending: "bg-yellow-100 text-yellow-800",
  processing: "bg-blue-100 text-blue-800",
  refunded: "bg-gray-200 text-gray-800",
  partially_refunded: "bg-amber-100 text-amber-800",
  shipped: "bg-purple-100 text-purple-800",
  delivered: "bg-emerald-100 text-emerald-800",
  completed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-800",
  rejected: "bg-red-100 text-red-800",
  payment_failed: "bg-red-100 text-red-800",
  default: "bg-gray-100 text-gray-800",
};
