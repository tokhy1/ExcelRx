"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Review { id: string; userId: string; productId: string; rating: number; title: string; body: string | null; status: string; createdAt: string; userEmail: string; productName: string; }

export default function ReviewsPage() {
  const [items, setItems] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  const fetch = () => {
    const p = new URLSearchParams(); if (statusFilter) p.set("status", statusFilter);
    apiFetch<{ items: Review[] }>(`/admin/reviews?${p}`)
      .then((d) => setItems(d.items))
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, [statusFilter]);

  async function moderate(id: string, status: string) {
    await apiFetch(`/admin/reviews/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    fetch();
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Reviews</h2>
      <div className="bg-white rounded-xl shadow-card p-4 mb-6">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border rounded-lg text-sm">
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
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.map((r) => (
              <tr key={r.id}>
                <td className="px-5 py-3">{r.productName}</td>
                <td className="px-5 py-3 text-text-secondary">{r.userEmail}</td>
                <td className="px-5 py-3">{Array.from({ length: 5 }, (_, i) => i < r.rating ? "★" : "☆").join("")}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${r.status === "approved" ? "bg-green-100 text-green-800" : r.status === "rejected" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"}`}>{r.status}</span></td>
                <td className="px-5 py-3 text-right space-x-2">
                  {r.status !== "approved" && <button onClick={() => moderate(r.id, "approved")} className="text-success text-xs hover:underline">Approve</button>}
                  {r.status !== "rejected" && <button onClick={() => moderate(r.id, "rejected")} className="text-error text-xs hover:underline">Reject</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
