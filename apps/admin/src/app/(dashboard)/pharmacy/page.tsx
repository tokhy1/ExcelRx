"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";
import { formatCurrency } from "@/lib/order.util";

interface Order {
  id: string; orderNumber: string; userEmail: string; status: string; total: string; currency: string; createdAt: string;
}

const PAGE_SIZE = 20;

export default function PharmacyPage() {
  const [items, setItems] = useState<Order[]>([]);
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
    const params = new URLSearchParams({ status: "processing", limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
    apiFetch<{ items: Order[]; total: number }>(`/admin/orders?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load orders", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page]);

  function confirmStatusUpdate(id: string, orderNumber: string, newStatus: string) {
    const actionLabel = newStatus === "dispensed" ? "Mark as Dispensed" : "Mark as Shipped";
    setConfirmDialog({
      open: true,
      title: actionLabel,
      message: `Are you sure you want to mark order #${orderNumber} as "${newStatus}"? This action cannot be undone.`,
      variant: newStatus === "shipped" ? "primary" : "warning",
      confirmLabel: actionLabel,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: newStatus }) });
          setMessage({ text: `Order #${orderNumber} marked as ${newStatus}`, type: "success" });
          loadData();
        } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to update status", type: "error" }); }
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
              <th className="text-left px-5 py-3">Order #</th>
              <th className="text-left px-5 py-3">Customer</th>
              <th className="text-left px-5 py-3">Total</th>
              <th className="text-left px-5 py-3">Date</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No orders awaiting dispensing</td></tr> :
             items.map((o) => (
              <tr key={o.id}>
                <td className="px-5 py-3"><Link href={`/orders/${o.id}`} className="text-primary hover:underline font-mono text-xs">{o.orderNumber}</Link></td>
                <td className="px-5 py-3 text-text-secondary">{o.userEmail}</td>
                <td className="px-5 py-3 font-medium">{formatCurrency(o.total, o.currency)}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(o.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button onClick={() => confirmStatusUpdate(o.id, o.orderNumber, "dispensed")} className="text-primary text-xs font-medium hover:underline">Mark Dispensed</button>
                  <button onClick={() => confirmStatusUpdate(o.id, o.orderNumber, "shipped")} className="text-success text-xs hover:underline">Mark Shipped</button>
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
