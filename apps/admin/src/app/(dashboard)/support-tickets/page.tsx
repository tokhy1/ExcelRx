"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatDate, formatDateTime } from "@/lib/format";
import { Pagination } from "@/components/pagination";

interface Ticket {
  id: string; userId: string; subject: string; message: string; status: string;
  priority: string; createdAt: string; updatedAt: string;
  userEmail: string; userFirstName: string; userLastName: string;
}

interface TicketDetail extends Ticket {
  replies?: { id: string; message: string; createdAt: string; isAdmin: boolean; userEmail: string }[];
}

export default function SupportTicketsPage() {
  const [items, setItems] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [selectedTicket, setSelectedTicket] = useState<TicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const limit = 20;

  const loadData = () => {
    setLoading(true);
    const p = new URLSearchParams();
    if (statusFilter) p.set("status", statusFilter);
    if (priorityFilter) p.set("priority", priorityFilter);
    p.set("limit", limit.toString());
    p.set("offset", (page * limit).toString());
    apiFetch<{ items: Ticket[]; total: number }>(`/admin/support-tickets?${p}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load tickets", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [statusFilter, priorityFilter, page]);

  async function updateTicket(id: string, update: { status?: string; priority?: string }) {
    try {
      await apiFetch(`/admin/support-tickets/${id}`, { method: "PATCH", body: JSON.stringify(update) });
      setMessage({ text: "Ticket updated successfully", type: "success" });
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to update ticket", type: "error" }); }
  }

  async function viewTicket(id: string) {
    setDetailLoading(true);
    try {
      const data = await apiFetch<TicketDetail>(`/admin/support-tickets/${id}`);
      setSelectedTicket(data);
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to load ticket details", type: "error" });
    } finally {
      setDetailLoading(false);
    }
  }

  const statusColor = (s: string) => {
    const m: Record<string, string> = {
      open: "bg-blue-100 text-blue-800",
      in_progress: "bg-yellow-100 text-yellow-800",
      resolved: "bg-green-100 text-green-800",
      closed: "bg-gray-200 text-gray-800",
    };
    return m[s] || "bg-gray-100 text-gray-800";
  };

  const priorityColor = (p: string) => {
    const m: Record<string, string> = {
      high: "bg-red-100 text-red-800",
      medium: "bg-yellow-100 text-yellow-800",
      low: "bg-gray-100 text-gray-600",
    };
    return m[p] || "bg-gray-100 text-gray-800";
  };

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Support Tickets</h2>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-4 mb-6 flex flex-wrap gap-3">
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(0); }} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All Priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Subject</th>
              <th className="text-left px-5 py-3">User</th>
              <th className="text-left px-5 py-3">Priority</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Date</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">No tickets found</td></tr> :
             items.map((t) => (
              <tr key={t.id} className="group">
                <td className="px-5 py-3 font-medium">{t.subject}</td>
                <td className="px-5 py-3 text-text-secondary">{t.userFirstName} {t.userLastName}<br /><span className="text-xs text-text-muted">{t.userEmail}</span></td>
                <td className="px-5 py-3">
                  <select
                    value={t.priority}
                    onChange={(e) => updateTicket(t.id, { priority: e.target.value })}
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border-0 cursor-pointer ${priorityColor(t.priority)}`}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </td>
                <td className="px-5 py-3">
                  <select
                    value={t.status}
                    onChange={(e) => updateTicket(t.id, { status: e.target.value })}
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border-0 cursor-pointer ${statusColor(t.status)}`}
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(t.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-right">
                  <button
                    onClick={() => viewTicket(t.id)}
                    className="text-primary text-xs hover:underline"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>

      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedTicket(null)}>
          <div className="bg-white rounded-xl shadow-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="text-lg font-semibold">{selectedTicket.subject}</h3>
              <button onClick={() => setSelectedTicket(null)} className="text-text-muted hover:text-text-secondary text-xl">&times;</button>
            </div>
            {detailLoading ? (
              <div className="p-8 text-center text-text-muted">Loading details...</div>
            ) : (
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-text-muted text-xs uppercase font-semibold">User</span>
                    <p className="mt-1">{selectedTicket.userFirstName} {selectedTicket.userLastName}</p>
                    <p className="text-text-muted">{selectedTicket.userEmail}</p>
                  </div>
                  <div>
                    <span className="text-text-muted text-xs uppercase font-semibold">Created</span>
                    <p className="mt-1">{new Date(selectedTicket.createdAt).toLocaleString("en-GB")}</p>
                  </div>
                  <div>
                    <span className="text-text-muted text-xs uppercase font-semibold">Status</span>
                    <p className="mt-1"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(selectedTicket.status)}`}>{selectedTicket.status.replace("_", " ")}</span></p>
                  </div>
                  <div>
                    <span className="text-text-muted text-xs uppercase font-semibold">Priority</span>
                    <p className="mt-1"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityColor(selectedTicket.priority)}`}>{selectedTicket.priority}</span></p>
                  </div>
                </div>
                <div>
                  <span className="text-text-muted text-xs uppercase font-semibold">Message</span>
                  <div className="mt-2 p-3 bg-gray-50 rounded-lg text-sm whitespace-pre-wrap">{selectedTicket.message}</div>
                </div>
                {selectedTicket.replies && selectedTicket.replies.length > 0 && (
                  <div>
                    <span className="text-text-muted text-xs uppercase font-semibold">Replies</span>
                    <div className="mt-2 space-y-3">
                      {selectedTicket.replies.map((r) => (
                        <div key={r.id} className={`p-3 rounded-lg text-sm ${r.isAdmin ? "bg-blue-50 ml-4" : "bg-gray-50"}`}>
                          <div className="flex justify-between text-xs text-text-muted mb-1">
                            <span>{r.userEmail}</span>
                            <span>{new Date(r.createdAt).toLocaleString("en-GB")}</span>
                          </div>
                          <p className="whitespace-pre-wrap">{r.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
