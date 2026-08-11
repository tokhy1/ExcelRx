"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface W { id: string; email: string; status: string; ipAddress: string | null; verifiedAt: string | null; createdAt: string; }

export default function WaitlistPage() {
  const [items, setItems] = useState<W[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);

  const fetch = () => {
    setLoading(true);
    apiFetch<{ items: W[]; total: number }>(`/admin/waitlist?limit=50&offset=${page * 50}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, [page]);

  async function exportCsv() {
    const store = (await import("@/lib/auth-store")).authActions.getState();
    const apiUrl = (await import("@/lib/api-client")).getApiUrl();
    const res = await fetch(`${apiUrl}/admin/waitlist/export`, {
      credentials: "include",
      headers: {
        ...(store.accessToken ? { Authorization: `Bearer ${store.accessToken}` } : {}),
        ...(store.csrfToken ? { "X-CSRF-Token": store.csrfToken } : {}),
      },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "waitlist.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Waitlist</h2>
        <button onClick={exportCsv} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Export CSV</button>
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
            {loading ? <tr><td colSpan={4} className="px-5 py-8 text-center">Loading...</td></tr> :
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
      </div>
    </div>
  );
}
