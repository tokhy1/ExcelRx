"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatDate, formatDateTime } from "@/lib/format";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";

interface Consultation {
  id: string; patientId: string; doctorId: string | null; treatmentId: string;
  status: string; clinicalNotes: string | null; rejectionReason: string | null;
  createdAt: string; patientEmail: string; patientFirstName: string; patientLastName: string;
  treatmentName: string;
}

interface ConsultationDetail {
  id: string; status: string; clinicalNotes: string | null; rejectionReason: string | null;
  createdAt: string; patientEmail: string; patientFirstName: string; patientLastName: string;
  treatmentName: string; answers: Array<{ question: string; answer: string }>;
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
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const limit = 20;

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const [rejectionModal, setRejectionModal] = useState<{ open: boolean; id: string }>({ open: false, id: "" });
  const [rejectionReason, setRejectionReason] = useState("");
  const [detailModal, setDetailModal] = useState<{ open: boolean; data: ConsultationDetail | null; loading: boolean }>({ open: false, data: null, loading: false });

  const loadData = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    apiFetch<{ items: Consultation[]; total: number }>(`/admin/consultations?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load consultations", type: "error" }))
      .finally(() => setLoading(false));
  }, [page, statusFilter]);

  useEffect(() => { loadData(); }, [loadData]);

  function confirmApprove(id: string, patientName: string) {
    setConfirmDialog({
      open: true,
      title: "Approve Consultation",
      message: `Are you sure you want to approve the consultation for ${patientName}? This will allow them to proceed with payment.`,
      variant: "primary",
      confirmLabel: "Approve",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/consultations/${id}/review`, {
            method: "PATCH",
            body: JSON.stringify({ action: "approve", notes: "" }),
          });
          setMessage({ text: "Consultation approved successfully", type: "success" });
          loadData();
        } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to approve", type: "error" }); }
      },
    });
  }

  function confirmRequestInfo(id: string, patientName: string) {
    setConfirmDialog({
      open: true,
      title: "Request More Information",
      message: `Request additional information from ${patientName}? They will be notified to provide more details.`,
      variant: "warning",
      confirmLabel: "Request Info",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/consultations/${id}/review`, {
            method: "PATCH",
            body: JSON.stringify({ action: "request_info", notes: "" }),
          });
          setMessage({ text: "Information requested from patient", type: "success" });
          loadData();
        } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to request info", type: "error" }); }
      },
    });
  }

  async function viewDetail(id: string) {
    setDetailModal({ open: true, data: null, loading: true });
    try {
      const data = await apiFetch<ConsultationDetail>(`/admin/consultations/${id}`);
      setDetailModal({ open: true, data, loading: false });
    } catch {
      setDetailModal({ open: false, data: null, loading: false });
      setMessage({ text: "Failed to load consultation details", type: "error" });
    }
  }

  function openRejectionModal(id: string) {
    setRejectionReason("");
    setRejectionModal({ open: true, id });
  }

  async function submitRejection() {
    if (!rejectionReason.trim()) {
      setMessage({ text: "Please enter a rejection reason", type: "error" });
      return;
    }
    try {
      await apiFetch(`/consultations/${rejectionModal.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action: "reject", notes: rejectionReason, reason: rejectionReason }),
      });
      setMessage({ text: "Consultation rejected", type: "success" });
      setRejectionModal({ open: false, id: "" });
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to reject", type: "error" }); }
  }

  const statusColor = (s: string) => {
    const m: Record<string, string> = {
      reviewing: "bg-yellow-100 text-yellow-800",
      approved: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
      pending: "bg-gray-100 text-gray-800",
      info_required: "bg-blue-100 text-blue-800",
    };
    return m[s] || "bg-gray-100 text-gray-800";
  };

  return (
    <div>
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      {rejectionModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-2">Reject Consultation</h3>
            <p className="text-sm text-text-secondary mb-4">Please provide a reason for rejection. This will be shown to the patient.</p>
            <label htmlFor="rejection-reason" className="sr-only">Rejection Reason</label>
            <textarea
              id="rejection-reason"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter rejection reason..."
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setRejectionModal({ open: false, id: "" })}
                className="px-4 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={submitRejection}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {detailModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full mx-4 p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-text-primary">Consultation Details</h3>
              <button onClick={() => setDetailModal({ open: false, data: null, loading: false })} className="text-text-muted hover:text-text-primary text-xl">&times;</button>
            </div>
            {detailModal.loading ? (
              <div className="flex items-center justify-center py-8"><div className="w-8 h-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>
            ) : detailModal.data ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-text-muted">Patient:</span> <span className="font-medium">{detailModal.data.patientFirstName} {detailModal.data.patientLastName}</span></div>
                  <div><span className="text-text-muted">Email:</span> {detailModal.data.patientEmail}</div>
                  <div><span className="text-text-muted">Treatment:</span> {detailModal.data.treatmentName}</div>
                  <div><span className="text-text-muted">Status:</span> <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(detailModal.data.status)}`}>{detailModal.data.status}</span></div>
                  <div><span className="text-text-muted">Date:</span> {new Date(detailModal.data.createdAt).toLocaleString("en-GB")}</div>
                </div>
                {detailModal.data.medicalHistory ? (
                  <div className="text-sm">
                    <h4 className="text-sm font-semibold mb-2">Medical History</h4>
                    <div className="space-y-1.5">
                      <div><span className="text-text-muted font-medium">Conditions:</span>{" "}
                        <span className="text-text-secondary">{detailModal.data.medicalHistory.conditions.join(", ") || "None reported"}</span></div>
                      <div><span className="text-text-muted font-medium">Allergies:</span>{" "}
                        <span className="text-text-secondary">{detailModal.data.medicalHistory.allergies.join(", ") || "None reported"}</span></div>
                      <div><span className="text-text-muted font-medium">Current Medications:</span>{" "}
                        <span className="text-text-secondary">{detailModal.data.medicalHistory.currentMedications.join(", ") || "None reported"}</span></div>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm"><span className="text-text-muted font-medium">Medical History:</span> <span className="text-text-secondary">No medical history on file</span></div>
                )}
                {detailModal.data.clinicalNotes && (
                  <div className="text-sm"><span className="text-text-muted font-medium">Clinical Notes:</span><p className="mt-1 text-text-secondary">{detailModal.data.clinicalNotes}</p></div>
                )}
                {detailModal.data.rejectionReason && (
                  <div className="text-sm"><span className="text-text-muted font-medium">Rejection Reason:</span><p className="mt-1 text-error">{detailModal.data.rejectionReason}</p></div>
                )}
                {detailModal.data.answers && detailModal.data.answers.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Questionnaire Answers</h4>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {detailModal.data.answers.map((a, i) => (
                        <div key={i} className="text-sm border border-gray-100 rounded-lg p-3">
                          <p className="font-medium text-text-primary">{a.question}</p>
                          <p className="text-text-secondary mt-1">{a.answer}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-text-muted text-sm">Failed to load details</p>
            )}
          </div>
        </div>
      )}

      <h2 className="text-2xl font-bold mb-6">Consultations</h2>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-4 mb-6 flex flex-wrap gap-3">
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All</option>
          <option value="reviewing">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="pending">Pending</option>
          <option value="info_required">Info Requested</option>
        </select>
      </div>
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Treatment</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Date</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No consultations found</td></tr> :
             items.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3">{c.patientFirstName} {c.patientLastName}</td>
                <td className="px-5 py-3 text-text-secondary">{c.treatmentName}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(c.status)}`}>{c.status}</span></td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(c.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button onClick={() => viewDetail(c.id)} className="text-primary text-xs hover:underline font-medium">View</button>
                  {c.status === "reviewing" && (
                    <>
                      <button onClick={() => confirmApprove(c.id, `${c.patientFirstName} ${c.patientLastName}`)} className="text-success text-xs font-medium hover:underline">Approve</button>
                      <button onClick={() => confirmRequestInfo(c.id, `${c.patientFirstName} ${c.patientLastName}`)} className="text-warning text-xs hover:underline">Request Info</button>
                      <button onClick={() => openRejectionModal(c.id)} className="text-error text-xs hover:underline">Reject</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
