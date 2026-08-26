import { ORDER_STATUS_LABELS } from "@excelrx/utils/client";

export const CONSULTATION_STATUS_CONFIG: Record<
  string,
  { label: string; color: string; icon: string }
> = {
  pending: { label: "Pending", color: "bg-warning/10 text-warning", icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
  reviewing: { label: "Under Review", color: "bg-primary/10 text-primary", icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" },
  approved: { label: "Approved", color: "bg-success/10 text-success", icon: "M5 13l4 4L19 7" },
  rejected: { label: "Rejected", color: "bg-error/10 text-error", icon: "M6 18L18 6M6 6l12 12" },
  info_required: { label: "More Info Needed", color: "bg-secondary/10 text-secondary-dark", icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
};

export interface ConsultationDisplayStatus {
  label: string;
  color: string;
  icon?: string;
  source: "order" | "consultation";
}

/**
 * Single source of truth for how a consultation's status should be displayed.
 *
 * After a doctor approves a consultation, the consultation status is fixed at
 * "approved" — what actually progresses is the linked order (paid -> processing
 * -> dispensed -> shipped -> completed). So once an order exists, the order
 * status is the authoritative, user-meaningful status. Before an order exists
 * (e.g. approved but not yet checked out), the consultation status is shown.
 */
export function getConsultationDisplayStatus(cons: {
  status: string;
  order?: { status: string } | null;
}): ConsultationDisplayStatus {
  if (cons.order && cons.order.status) {
    const meta = ORDER_STATUS_LABELS[cons.order.status];
    if (meta) {
      return { label: meta.label, color: meta.color, source: "order" };
    }
    return { label: cons.order.status, color: "bg-gray-100 text-gray-600", source: "order" };
  }

  const meta = CONSULTATION_STATUS_CONFIG[cons.status] ?? CONSULTATION_STATUS_CONFIG.pending!;
  return { label: meta.label, color: meta.color, icon: meta.icon, source: "consultation" };
}
