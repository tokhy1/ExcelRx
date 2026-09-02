"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { formatDate, formatDateTime } from "@/lib/format";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";
import {
  Stethoscope,
  CheckCircle2,
  XCircle,
  HelpCircle,
  FileText,
  Clock,
  User,
  AlertTriangle,
  ChevronRight,
  Filter,
  Check,
  X,
  Eye,
  HeartPulse,
  AlertCircle,
} from "lucide-react";

interface Consultation {
  id: string;
  patientId: string;
  doctorId: string | null;
  treatmentId: string;
  status: string;
  clinicalNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  patientEmail: string;
  patientFirstName: string;
  patientLastName: string;
  treatmentName: string;
}

interface ConsultationDetail {
  id: string;
  status: string;
  clinicalNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  patientEmail: string;
  patientFirstName: string;
  patientLastName: string;
  treatmentName: string;
  answers: Array<{
    questionId?: string;
    question: string;
    type?: string;
    answer: string;
    isFlagged?: boolean;
    flagAction?: string | null;
    flagMessage?: string | null;
  }>;
  medicalHistory: {
    conditions: string[];
    allergies: string[];
    currentMedications: string[];
  } | null;
}

export default function ConsultationsPage() {
  const [items, setItems] = useState<Consultation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("reviewing");
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const limit = 20;

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    variant: "danger" | "warning" | "primary";
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: "",
    message: "",
    variant: "primary",
    confirmLabel: "Confirm",
    onConfirm: () => {},
  });

  const [rejectionModal, setRejectionModal] = useState<{ open: boolean; id: string }>({
    open: false,
    id: "",
  });
  const [rejectionReason, setRejectionReason] = useState("");
  const [detailModal, setDetailModal] = useState<{
    open: boolean;
    data: ConsultationDetail | null;
    loading: boolean;
  }>({ open: false, data: null, loading: false });

  const loadData = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    apiFetch<{ items: Consultation[]; total: number }>(`/admin/consultations?${params}`)
      .then((d) => {
        setItems(d.items);
        setTotal(d.total);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load consultations", type: "error" })
      )
      .finally(() => setLoading(false));
  }, [page, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function confirmApprove(id: string, patientName: string) {
    setConfirmDialog({
      open: true,
      title: "Approve Clinical Consultation",
      message: `Approve consultation for ${patientName}? This will generate the electronic prescription authorization and allow the patient to checkout.`,
      variant: "primary",
      confirmLabel: "Approve Prescription",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/consultations/${id}/review`, {
            method: "PATCH",
            body: JSON.stringify({ action: "approve", notes: "" }),
          });
          setMessage({ text: "Consultation approved successfully", type: "success" });
          loadData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to approve", type: "error" });
        }
      },
    });
  }

  function confirmRequestInfo(id: string, patientName: string) {
    setConfirmDialog({
      open: true,
      title: "Request More Information",
      message: `Request additional medical details from ${patientName}? They will be notified via email to reply with clarifying information.`,
      variant: "warning",
      confirmLabel: "Request Information",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/consultations/${id}/review`, {
            method: "PATCH",
            body: JSON.stringify({ action: "request_info", notes: "" }),
          });
          setMessage({ text: "Information requested from patient", type: "success" });
          loadData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to request info", type: "error" });
        }
      },
    });
  }

  async function handleReject() {
    if (!rejectionReason.trim()) {
      setMessage({ text: "Please enter a clinical reason for rejection", type: "error" });
      return;
    }
    try {
      await apiFetch(`/consultations/${rejectionModal.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action: "reject", notes: rejectionReason }),
      });
      setRejectionModal({ open: false, id: "" });
      setRejectionReason("");
      setMessage({ text: "Consultation declined with clinical rationale", type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to decline", type: "error" });
    }
  }

  async function openDetail(id: string) {
    setDetailModal({ open: true, data: null, loading: true });
    try {
      const data = await apiFetch<ConsultationDetail>(`/admin/consultations/${id}`);
      setDetailModal({ open: true, data, loading: false });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to load details", type: "error" });
      setDetailModal({ open: false, data: null, loading: false });
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "approved":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
      case "reviewing":
        return "bg-cyan-50 text-cyan-700 border-cyan-200/60";
      case "pending":
        return "bg-amber-50 text-amber-700 border-amber-200/60";
      case "info_required":
        return "bg-blue-50 text-blue-700 border-blue-200/60";
      case "rejected":
        return "bg-rose-50 text-rose-700 border-rose-200/60";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const tabs = [
    { label: "Review Queue", value: "reviewing" },
    { label: "Pending Entry", value: "pending" },
    { label: "Info Required", value: "info_required" },
    { label: "Approved", value: "approved" },
    { label: "Declined", value: "rejected" },
    { label: "All Cases", value: "" },
  ];

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Doctor"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Clinical Consultations
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            GMC prescriber review queue and patient questionnaire evaluations
          </p>
        </div>
      </div>

      {/* Alert message */}
      {message.text && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="size-4 text-rose-600 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Main Card Container */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-2xl max-w-fit">
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => {
                setStatusFilter(t.value);
                setPage(0);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === t.value
                  ? "bg-surface-light text-ink-primary shadow-xs"
                  : "text-ink-muted hover:text-ink-primary"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Patient</th>
                <th className="py-3.5 px-3">Treatment / Condition</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3">Date Submitted</th>
                <th className="py-3.5 px-3 text-right">Prescriber Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-xs text-ink-muted">
                    No clinical consultations found in this queue state.
                  </td>
                </tr>
              ) : (
                items.map((c) => {
                  const patientName = `${c.patientFirstName || "Patient"} ${c.patientLastName || ""}`;
                  return (
                    <tr key={c.id} className="group hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-xs text-ink-primary flex items-center gap-2">
                          <User className="size-4 text-accent-brand shrink-0" />
                          <span>{patientName}</span>
                        </div>
                        <div className="text-[11px] text-ink-muted">{c.patientEmail}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-xs font-bold text-ink-primary">{c.treatmentName}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${getStatusBadge(
                            c.status
                          )}`}
                        >
                          {c.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink-muted">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetail(c.id)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 text-ink-primary text-xs font-bold hover:bg-slate-200 transition-all inline-flex items-center gap-1"
                          >
                            <Eye className="size-3.5 text-ink-muted" /> Review Responses
                          </button>

                          {(c.status === "pending" || c.status === "reviewing") && (
                            <>
                              <button
                                type="button"
                                onClick={() => confirmApprove(c.id, patientName)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition-all inline-flex items-center gap-1"
                                title="Approve Prescription"
                              >
                                <Check className="size-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => confirmRequestInfo(c.id, patientName)}
                                className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-100 transition-all"
                                title="Request Info"
                              >
                                Info
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectionModal({ open: true, id: c.id })}
                                className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-all"
                                title="Decline"
                              >
                                Decline
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > limit && (
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-ink-muted font-medium">
              Showing {items.length} of {total} clinical evaluations
            </span>
            <Pagination page={page} total={total} limit={limit} onPageChange={(p) => setPage(p)} />
          </div>
        )}
      </div>

      {/* Clinical Review Detail Modal */}
      {detailModal.open && (
        <div
          className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in"
          onClick={() => setDetailModal({ open: false, data: null, loading: false })}
        >
          <div
            className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-2xl bg-primary-brand text-accent-brand">
                  <HeartPulse className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-ink-primary">
                    Clinical Evaluation & Medical Questionnaire
                  </h3>
                  <p className="text-xs text-ink-muted">
                    {detailModal.data?.treatmentName} · Patient: {detailModal.data?.patientFirstName}{" "}
                    {detailModal.data?.patientLastName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal({ open: false, data: null, loading: false })}
                className="text-ink-muted hover:text-ink-primary text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-6 pr-2">
              {detailModal.loading ? (
                <div className="py-16 text-center">
                  <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                </div>
              ) : (
                <>
                  {/* Medical History Summary */}
                  {detailModal.data?.medicalHistory && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                      <h4 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                        Patient Medical Background
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="font-bold text-ink-muted block mb-1">Conditions:</span>
                          <p className="font-semibold text-ink-primary">
                            {detailModal.data.medicalHistory.conditions?.join(", ") || "None"}
                          </p>
                        </div>
                        <div>
                          <span className="font-bold text-ink-muted block mb-1">Known Allergies:</span>
                          <p className="font-semibold text-rose-600">
                            {detailModal.data.medicalHistory.allergies?.join(", ") || "None reported"}
                          </p>
                        </div>
                        <div>
                          <span className="font-bold text-ink-muted block mb-1">Current Meds:</span>
                          <p className="font-semibold text-ink-primary">
                            {detailModal.data.medicalHistory.currentMedications?.join(", ") || "None"}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Questionnaire Responses */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                        Consultation Questionnaire Responses
                      </h4>
                      {detailModal.data?.answers?.some((a) => a.isFlagged) && (
                        <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                          <AlertCircle className="size-3 text-amber-600" />
                          <span>Clinical Flags Present</span>
                        </span>
                      )}
                    </div>
                    <div className="space-y-3">
                      {detailModal.data?.answers?.map((ans, idx) => {
                        const typeMap: Record<string, string> = {
                          boolean: "Yes / No",
                          single_choice: "Single Choice",
                          multiple_choice: "Multiple Choice",
                          text: "Free Text",
                          number_range: "Numeric",
                          date: "Date",
                        };

                        return (
                          <div
                            key={idx}
                            className={`p-4 rounded-2xl border transition-all ${
                              ans.isFlagged
                                ? "bg-amber-50/40 border-amber-200/80"
                                : "bg-surface-brand border-slate-200"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <p className="text-xs font-extrabold text-ink-primary">
                                <span className="text-accent-brand font-mono mr-1.5 font-bold">Q{idx + 1}:</span>
                                {ans.question}
                              </p>
                              {ans.type && (
                                <span className="text-[10px] font-bold text-ink-muted bg-slate-100 px-2 py-0.5 rounded shrink-0">
                                  {typeMap[ans.type] || ans.type}
                                </span>
                              )}
                            </div>

                            <p className="text-xs font-bold text-ink-primary bg-surface-light p-3 rounded-xl border border-slate-100 mt-2">
                              {ans.answer || "—"}
                            </p>

                            {ans.isFlagged && (
                              <div className="mt-2.5 p-2.5 rounded-xl bg-amber-100/70 border border-amber-300/60 text-amber-900 text-xs font-medium flex items-start gap-2">
                                <AlertCircle className="size-4 text-amber-700 shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-bold uppercase tracking-wider text-[10px] block">
                                    {ans.flagAction === "reject"
                                      ? "Clinical Contraindication"
                                      : ans.flagAction === "refer"
                                      ? "Mandatory GMC Prescriber Review"
                                      : "Clinical Advisory"}
                                  </span>
                                  <span>{ans.flagMessage || "Flagged based on clinical safety triage rule."}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {(!detailModal.data?.answers || detailModal.data.answers.length === 0) && (
                        <p className="text-xs text-ink-muted py-4 text-center">
                          No questionnaire answers recorded for this entry.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rejection Modal */}
      {rejectionModal.open && (
        <div className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-ink-primary">Decline Consultation</h3>
            <p className="text-xs text-ink-secondary">
              Provide clinical reasoning for declining this consultation. The patient will be notified and advised accordingly.
            </p>
            <textarea
              rows={3}
              placeholder="e.g. Contraindicated due to reported allergy or medication conflict..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectionModal({ open: false, id: "" })}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReject}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-sm"
              >
                Confirm Decline
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
