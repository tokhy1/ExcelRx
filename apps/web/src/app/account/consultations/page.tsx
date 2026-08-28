"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { getConsultationDisplayStatus } from "@/lib/consultation-status";
import { Button } from "@excelrx/ui";
import { ClipboardList, Stethoscope, ArrowRight, AlertCircle, Clock } from "lucide-react";

interface Consultation {
  id: string;
  treatmentId: string;
  treatmentName?: string;
  status: string;
  clinicalNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  order?: {
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
  } | null;
}

export default function AccountConsultationsPage() {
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
        })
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
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading consultations...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Clinical Records
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
              Medical Consultations
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Questionnaire submissions and doctor prescribing evaluations.
            </p>
          </div>
          <Link
            href="/treatments"
            className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all self-start sm:self-auto"
          >
            <Stethoscope className="size-4" />
            <span>New Consultation</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {consultations.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center space-y-4 shadow-sm">
          <ClipboardList className="size-12 text-ink-muted mx-auto opacity-40" />
          <h2 className="text-xl font-extrabold text-ink-primary">No consultations on file</h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            You haven&apos;t started an online consultation yet. Choose a condition to begin.
          </p>
          <Link
            href="/treatments"
            className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-7 py-3 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
          >
            <span>Browse Clinical Treatments</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {consultations.map((c) => {
            const displayStatus = getConsultationDisplayStatus({
              status: c.status,
              order: c.order,
            });
            return (
              <div
                key={c.id}
                className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm hover:border-accent-brand hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-extrabold text-ink-primary">
                      {c.treatmentName || "Clinical Consultation"}
                    </h3>
                    <span className="text-xs font-bold px-3 py-0.5 rounded-full bg-accent-brand/10 text-accent-brand uppercase">
                      {displayStatus.label}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">
                    Submitted {new Date(c.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    {c.reviewedAt && ` • Reviewed ${new Date(c.reviewedAt).toLocaleDateString("en-GB")}`}
                  </p>
                  {c.clinicalNotes && (
                    <p className="text-xs text-ink-secondary mt-2 bg-surface-brand p-3 rounded-xl border border-slate-100 italic">
                      Doctor note: &ldquo;{c.clinicalNotes}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                  <Link
                    href={`/account/consultations/${c.id}`}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-surface-brand border border-slate-200 text-xs font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-all"
                  >
                    <span>View Details</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
