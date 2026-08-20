"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";

interface Prescription {
  id: string;
  consultationId: string;
  patientId: string;
  treatmentId: string;
  status: string;
  issuedAt: string;
  validUntil: string | null;
  patientEmail?: string;
  patientFirstName?: string;
  patientLastName?: string;
  treatmentName?: string;
}

const PAGE_SIZE = 20;

export default function PharmacyPage() {
  const [items, setItems] = useState<Prescription[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({ status: "issued", limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
    apiFetch<{ items: Prescription[]; total: number }>(`/prescriptions?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load prescriptions", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page]);

  function confirmDispense(prescription: Prescription) {
    setConfirmDialog({
      open: true,
      title: "Mark Prescription as Dispensed",
      message: `Dispense ${prescription.treatmentName || "this prescription"} for ${prescription.patientFirstName ? `${prescription.patientFirstName} ${prescription.patientLastName || ""}`.trim() : prescription.patientEmail || "this patient"}?`,
      variant: "warning",
      confirmLabel: "Mark Dispensed",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/prescriptions/${prescription.id}/dispense`, { method: "PATCH", body: JSON.stringify({}) });
          setMessage({ text: "Prescription marked as dispensed", type: "success" });
          loadData();
        } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to dispense prescription", type: "error" }); }
      },
    });
  }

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

      <h2 className="text-2xl font-bold mb-6">Pharmacy Dispensing Queue</h2>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Treatment</th>
              <th className="text-left px-5 py-3">Issued</th>
              <th className="text-left px-5 py-3">Valid Until</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No prescriptions awaiting dispensing</td></tr> :
             items.map((prescription) => (
              <tr key={prescription.id}>
                <td className="px-5 py-3">
                  <p className="font-medium text-text-primary">
                    {prescription.patientFirstName || prescription.patientLastName
                      ? `${prescription.patientFirstName || ""} ${prescription.patientLastName || ""}`.trim()
                      : "Unknown"}
                  </p>
                  {prescription.patientEmail && <p className="text-xs text-text-muted">{prescription.patientEmail}</p>}
                </td>
                <td className="px-5 py-3 text-text-secondary">{prescription.treatmentName || "—"}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(prescription.issuedAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{prescription.validUntil ? new Date(prescription.validUntil).toLocaleDateString("en-GB") : "Not set"}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button onClick={() => confirmDispense(prescription)} className="text-primary text-xs font-medium hover:underline">Mark Dispensed</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
