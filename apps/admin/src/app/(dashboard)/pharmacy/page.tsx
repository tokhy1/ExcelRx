"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";
import { formatDate } from "@/lib/format";
import {
  CheckSquare,
  PackageCheck,
  User,
  Pill,
  Clock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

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
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });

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

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({
      status: "issued",
      limit: String(PAGE_SIZE),
      offset: String(page * PAGE_SIZE),
    });
    apiFetch<{ items: Prescription[]; total: number }>(`/prescriptions?${params}`)
      .then((d) => {
        setItems(d.items);
        setTotal(d.total);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load prescriptions", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [page]);

  function confirmDispense(prescription: Prescription) {
    const patientName = prescription.patientFirstName
      ? `${prescription.patientFirstName} ${prescription.patientLastName || ""}`.trim()
      : prescription.patientEmail || "this patient";

    setConfirmDialog({
      open: true,
      title: "Dispense Prescription",
      message: `Authorize and mark ${prescription.treatmentName || "this medication"} as physically dispensed for ${patientName}? Inventory will be decremented accordingly.`,
      variant: "warning",
      confirmLabel: "Mark Dispensed",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/prescriptions/${prescription.id}/dispense`, {
            method: "PATCH",
            body: JSON.stringify({}),
          });
          setMessage({ text: "Prescription successfully marked as dispensed", type: "success" });
          loadData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to dispense prescription", type: "error" });
        }
      },
    });
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Pharmacist"]}>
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
            Pharmacy Dispensing Queue
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            GPhC-registered dispensary fulfillment and prescription release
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
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs font-extrabold text-ink-primary">
            <CheckSquare className="size-4 text-accent-brand" />
            <span>Prescriptions Ready for Dispensing ({total})</span>
          </div>
          <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
            Node: GPhC #9013248
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Patient</th>
                <th className="py-3.5 px-3">Authorized Treatment</th>
                <th className="py-3.5 px-3">Issued Date</th>
                <th className="py-3.5 px-3">Valid Until</th>
                <th className="py-3.5 px-3 text-right">Dispensing Action</th>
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
                    No prescriptions currently awaiting physical dispensing.
                  </td>
                </tr>
              ) : (
                items.map((p) => {
                  const patientName =
                    p.patientFirstName || p.patientLastName
                      ? `${p.patientFirstName || ""} ${p.patientLastName || ""}`.trim()
                      : "Patient";

                  return (
                    <tr key={p.id} className="group hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-xs text-ink-primary flex items-center gap-2">
                          <User className="size-4 text-accent-brand shrink-0" />
                          <span>{patientName}</span>
                        </div>
                        {p.patientEmail && (
                          <div className="text-[11px] text-ink-muted">{p.patientEmail}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
                          <Pill className="size-3.5 text-accent-brand" />
                          <span>{p.treatmentName || "Standard Prescription"}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink-muted">
                        {formatDate(p.issuedAt)}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink-muted">
                        {p.validUntil ? formatDate(p.validUntil) : "6 Months (Standard)"}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => confirmDispense(p)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-accent-brand/10 text-accent-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
                        >
                          <PackageCheck className="size-4" />
                          <span>Dispense & Pack</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > PAGE_SIZE && (
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-ink-muted font-medium">
              Showing {items.length} of {total} queue items
            </span>
            <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
    </AuthGuard>
  );
}
