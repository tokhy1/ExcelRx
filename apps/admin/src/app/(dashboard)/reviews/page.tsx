"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface Review {
  id: string; userId: string; productId: string; rating: number; title: string;
  body: string | null; status: string; createdAt: string; userEmail: string;
  userFirstName: string; userLastName: string; productName: string;
}

export default function ReviewsPage() {
  const [items, setItems] = useState<Review[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const limit = 20;

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const loadData = () => {
    setLoading(true);
    const p = new URLSearchParams();
    if (statusFilter) p.set("status", statusFilter);
    p.set("limit", limit.toString());
    p.set("offset", (page * limit).toString());
    apiFetch<{ items: Review[]; total: number }>(`/admin/reviews?${p}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load reviews", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [statusFilter, page]);

  function confirmModerate(id: string, status: string) {
    setConfirmDialog({
      open: true,
      title: status === "approved" ? "Approve Review" : "Reject Review",
      message: status === "approved"
        ? "This review will be visible to customers on the product page."
        : "This review will be hidden from customers.",
      variant: status === "rejected" ? "danger" : "primary",
      confirmLabel: status === "approved" ? "Approve" : "Reject",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/reviews/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
          setMessage({ text: `Review ${status} successfully`, type: "success" });
          loadData();
        } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to moderate review", type: "error" }); }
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

      <h2 className="text-2xl font-bold mb-6">Reviews</h2>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-4 mb-6">
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Product</th>
              <th className="text-left px-5 py-3">User</th>
              <th className="text-left px-5 py-3">Rating</th>
              <th className="text-left px-5 py-3">Title</th>
              <th className="text-left px-5 py-3">Body</th>
              <th className="text-left px-5 py-3">Date</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={8} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={8} className="px-5 py-8 text-center text-text-muted">No reviews found</td></tr> :
             items.map((r) => (
              <tr key={r.id}>
                <td className="px-5 py-3 font-medium">{r.productName}</td>
                <td className="px-5 py-3 text-text-secondary">{r.userFirstName} {r.userLastName}</td>
                <td className="px-5 py-3">
                  <span className="text-amber-500">{Array.from({ length: 5 }, (_, i) => i < r.rating ? "★" : "☆").join("")}</span>
                </td>
                <td className="px-5 py-3 max-w-xs truncate" title={r.title || ""}>{r.title || <span className="text-text-muted italic">No title</span>}</td>
                <td className="px-5 py-3 max-w-xs truncate" title={r.body || ""}>{r.body ? (r.body.length > 100 ? r.body.slice(0, 100) + "..." : r.body) : <span className="text-text-muted italic">No body</span>}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(r.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${r.status === "approved" ? "bg-green-100 text-green-800" : r.status === "rejected" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"}`}>{r.status}</span>
                </td>
                <td className="px-5 py-3 text-right space-x-2">
                  {r.status !== "approved" && <button onClick={() => confirmModerate(r.id, "approved")} className="text-success text-xs hover:underline font-medium">Approve</button>}
                  {r.status !== "rejected" && <button onClick={() => confirmModerate(r.id, "rejected")} className="text-error text-xs hover:underline">Reject</button>}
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
