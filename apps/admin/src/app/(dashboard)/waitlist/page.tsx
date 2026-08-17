"use client";

import { useEffect, useState } from "react";
import { apiFetch, getApiUrl } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { authActions } from "@/lib/auth-store";
import { Pagination } from "@/components/pagination";

interface WaitlistEntry {
  id: string; email: string; status: string; ipAddress: string | null;
  verifiedAt: string | null; createdAt: string;
}

export default function WaitlistPage() {
  const [items, setItems] = useState<WaitlistEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [exporting, setExporting] = useState(false);
  const limit = 50;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    if (statusFilter) params.set("status", statusFilter);
    apiFetch<{ items: WaitlistEntry[]; total: number }>(`/admin/waitlist?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load waitlist", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, statusFilter]);

  async function exportCsv() {
    setExporting(true);
    try {
      const store = authActions.getState();
      const apiUrl = getApiUrl();
      const res = await window.fetch(`${apiUrl}/admin/waitlist/export`, {
        credentials: "include",
        headers: {
          ...(store.accessToken ? { Authorization: `Bearer ${store.accessToken}` } : {}),
          ...(store.csrfToken ? { "X-CSRF-Token": store.csrfToken } : {}),
        },
      });
      if (!res.ok) throw new Error("Failed to export");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "waitlist.csv";
      a.click();
      URL.revokeObjectURL(url);
      setMessage({ text: "CSV exported successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to export CSV", type: "error" });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Waitlist</h2>
        <button
          onClick={exportCsv}
          disabled={exporting}
          className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
        >
          {exporting ? "Exporting..." : "Export CSV"}
        </button>
      </div>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-4 mb-6">
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All Statuses</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Email</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Verified</th>
              <th className="text-left px-5 py-3">Registered</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={4} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={4} className="px-5 py-8 text-center text-text-muted">No entries found</td></tr> :
             items.map((w) => (
              <tr key={w.id}>
                <td className="px-5 py-3">{w.email}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${w.status === "verified" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>{w.status}</span></td>
                <td className="px-5 py-3 text-text-muted text-xs">{w.verifiedAt ? new Date(w.verifiedAt).toLocaleDateString("en-GB") : "—"}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(w.createdAt).toLocaleDateString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
