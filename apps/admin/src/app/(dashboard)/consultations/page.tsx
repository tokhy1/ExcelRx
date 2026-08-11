"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Consultation {
  id: string; patientId: string; doctorId: string | null; treatmentId: string;
  status: string; clinicalNotes: string | null; rejectionReason: string | null;
  createdAt: string; patientEmail: string; patientFirstName: string; patientLastName: string;
  treatmentName: string;
}

export default function ConsultationsPage() {
  const [items, setItems] = useState<Consultation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("reviewing");
  const [page, setPage] = useState(0);
  const limit = 20;

  const fetch = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    apiFetch<{ items: Consultation[]; total: number }>(`/admin/consultations?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, [page, statusFilter]);

  async function review(id: string, action: string) {
    const note = action === "reject" ? prompt("Rejection reason:") : "";
    try {
      await apiFetch(`/consultations/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action, notes: note || undefined, reason: action === "reject" ? note : undefined }),
      });
      fetch();
    } catch (err: any) { alert(err.message); }
  }

  const statusColor = (s: string) => {
    const m: Record<string, string> = {
      reviewing: "bg-yellow-100 text-yellow-800",
      approved: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
      pending: "bg-gray-100 text-gray-800",
    };
    return m[s] || "bg-gray-100 text-gray-800";
  };

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Consultations</h2>
      <div className="bg-white rounded-xl shadow-card p-4 mb-6 flex flex-wrap gap-3">
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All</option>
          <option value="reviewing">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="pending">Pending</option>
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
             items.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3">{c.patientFirstName} {c.patientLastName}</td>
                <td className="px-5 py-3 text-text-secondary">{c.treatmentName}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(c.status)}`}>{c.status}</span></td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(c.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  {c.status === "reviewing" && (
                    <>
                      <button onClick={() => review(c.id, "approve")} className="text-success text-xs font-medium hover:underline">Approve</button>
                      <button onClick={() => review(c.id, "reject")} className="text-error text-xs hover:underline">Reject</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
