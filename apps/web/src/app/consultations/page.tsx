"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";

interface Consultation {
  id: string;
  status: string;
  treatmentId: string;
  clinicalNotes: string | null;
  rejectionReason: string | null;
  startedAt: string;
  reviewedAt: string | null;
  createdAt: string;
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
  } | null;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  pending: { label: "Pending", color: "bg-warning/10 text-warning", icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
  reviewing: { label: "Under Review", color: "bg-primary/10 text-primary", icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" },
  approved: { label: "Approved", color: "bg-success/10 text-success", icon: "M5 13l4 4L19 7" },
  rejected: { label: "Rejected", color: "bg-error/10 text-error", icon: "M6 18L18 6M6 6l12 12" },
  info_required: { label: "More Info Needed", color: "bg-secondary/10 text-secondary-dark", icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
};

const ORDER_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  payment_pending: { label: "Payment Pending", color: "bg-warning/10 text-warning" },
  paid: { label: "Paid", color: "bg-success/10 text-success" },
  processing: { label: "Processing", color: "bg-primary/10 text-primary" },
  dispensed: { label: "Dispensed", color: "bg-primary/10 text-primary" },
  shipped: { label: "Shipped", color: "bg-secondary/10 text-secondary-dark" },
  delivered: { label: "Delivered", color: "bg-success/10 text-success" },
  completed: { label: "Completed", color: "bg-success/10 text-success" },
  cancelled: { label: "Cancelled", color: "bg-error/10 text-error" },
  refunded: { label: "Refunded", color: "bg-error/10 text-error" },
  rejected: { label: "Rejected", color: "bg-error/10 text-error" },
};

export default function ConsultationsPage() {
  return (
    <AuthGuard>
      <ConsultationsContent />
    </AuthGuard>
  );
}

function ConsultationsContent() {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadConsultations();
  }, []);

  const loadConsultations = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Consultation[]>("/consultations");
      const consultationList = data || [];
      
      const withOrders = await Promise.all(
        consultationList.map(async (cons) => {
          try {
            const order = await apiFetch<Consultation["order"]>(`/orders/by-consultation/${cons.id}`);
            return { ...cons, order };
          } catch {
            return { ...cons, order: null };
          }
        }),
      );
      
      setConsultations(withOrders);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load consultations");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading consultations...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-surface-warm">
      <div className="container-page py-8">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h1 className="font-display text-display-sm font-bold text-text-primary">My Consultations</h1>
            <Link href="/treatments" className="text-sm text-primary hover:underline">
              Browse Treatments →
            </Link>
          </div>

          {error && (
            <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>
          )}

          {consultations.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-card p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-primary/5 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h2 className="font-display text-lg font-bold text-text-primary mb-2">No consultations yet</h2>
              <p className="text-text-secondary mb-6">Browse our treatments and start a consultation to get started.</p>
              <Link href="/treatments" className="btn-primary inline-flex">Browse Treatments</Link>
            </div>
          ) : (
            <div className="space-y-3">
              {consultations.map((cons) => {
                const config = STATUS_CONFIG[cons.status] ?? STATUS_CONFIG.pending!;
                const hasOrder = cons.order && cons.order.id;
                const orderStatusConfig = hasOrder ? ORDER_STATUS_LABELS[cons.order!.status] : null;
                return (
                  <div key={cons.id} className="bg-white rounded-2xl shadow-card p-5 hover:shadow-card-hover transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.color}`}>
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                              <path strokeLinecap="round" strokeLinejoin="round" d={config.icon} />
                            </svg>
                            {config.label}
                          </span>
                          <span className="text-xs text-text-muted">
                            {new Date(cons.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </div>
                        <p className="text-sm text-text-secondary">
                          Consultation ID: <code className="text-xs bg-surface-warm px-1.5 py-0.5 rounded">{cons.id.slice(0, 8)}</code>
                        </p>
                        {cons.clinicalNotes && (
                          <p className="text-sm text-text-secondary mt-2">
                            <strong>Doctor notes:</strong> {cons.clinicalNotes}
                          </p>
                        )}
                        {cons.rejectionReason && (
                          <p className="text-sm text-error mt-2">
                            <strong>Reason:</strong> {cons.rejectionReason}
                          </p>
                        )}
                        {cons.reviewedAt && (
                          <p className="text-xs text-text-muted mt-2">
                            Reviewed on {new Date(cons.reviewedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                          </p>
                        )}
                      </div>
                    </div>
                    {cons.status === "info_required" && (
                      <div className="mt-3 p-3 bg-secondary/5 border border-secondary/20 rounded-xl">
                        <p className="text-sm text-text-secondary">
                          A doctor has requested more information. Please review your answers and update them.
                        </p>
                      </div>
                    )}
                    {cons.status === "approved" && !hasOrder && (
                      <div className="mt-3 p-3 bg-success/5 border border-success/20 rounded-xl">
                        <p className="text-sm text-success font-medium mb-2">
                          Your consultation has been approved. You can now proceed to order your treatment.
                        </p>
                        <Link
                          href={`/checkout?consultationId=${cons.id}`}
                          className="btn-primary text-sm"
                        >
                          Proceed to Checkout →
                        </Link>
                      </div>
                    )}
                    {hasOrder && (
                      <div className="mt-3 p-3 bg-primary/5 border border-primary/20 rounded-xl">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-text-primary">
                              Order {cons.order!.orderNumber}
                            </p>
                            <p className="text-xs text-text-secondary mt-0.5">
                              {new Date(cons.order!.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} — £{Number(cons.order!.total).toFixed(2)}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${orderStatusConfig?.color ?? "bg-gray-100 text-gray-600"}`}>
                              {orderStatusConfig?.label ?? cons.order!.status}
                            </span>
                            <Link
                              href={`/account`}
                              className="text-sm text-primary hover:underline font-medium"
                            >
                              View →
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 text-center">
            <Link href="/account" className="text-sm text-text-secondary hover:text-primary">← Back to My Account</Link>
          </div>
        </div>
      </div>
    </div>
  );
}