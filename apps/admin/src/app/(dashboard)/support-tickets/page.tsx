"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { Pagination } from "@/components/pagination";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  LifeBuoy,
  MessageSquare,
  Filter,
  CheckCircle2,
  AlertCircle,
  Clock,
  User,
  Send,
  Flag,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

interface Ticket {
  id: string;
  userId: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
  userEmail: string;
  userFirstName: string;
  userLastName: string;
}

interface TicketDetail extends Ticket {
  replies?: {
    id: string;
    message: string;
    createdAt: string;
    isAdmin: boolean;
    userEmail: string;
  }[];
}

export default function SupportTicketsPage() {
  const [items, setItems] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [selectedTicket, setSelectedTicket] = useState<TicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const limit = 20;

  const loadData = () => {
    setLoading(true);
    const p = new URLSearchParams();
    if (statusFilter) p.set("status", statusFilter);
    if (priorityFilter) p.set("priority", priorityFilter);
    p.set("limit", limit.toString());
    p.set("offset", (page * limit).toString());
    apiFetch<{ items: Ticket[]; total: number }>(`/admin/support-tickets?${p}`)
      .then((d) => {
        setItems(d.items);
        setTotal(d.total);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load tickets", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, priorityFilter, page]);

  async function updateTicket(id: string, update: { status?: string; priority?: string }) {
    try {
      await apiFetch(`/admin/support-tickets/${id}`, {
        method: "PATCH",
        body: JSON.stringify(update),
      });
      setMessage({ text: "Ticket status updated successfully", type: "success" });
      loadData();
      if (selectedTicket && selectedTicket.id === id) {
        setSelectedTicket({ ...selectedTicket, ...update });
      }
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update ticket", type: "error" });
    }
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

  async function sendReply() {
    if (!selectedTicket || !replyText.trim()) return;
    setSubmittingReply(true);
    try {
      await apiFetch(`/admin/support-tickets/${selectedTicket.id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message: replyText.trim() }),
      });
      setReplyText("");
      // Refresh detail
      const data = await apiFetch<TicketDetail>(`/admin/support-tickets/${selectedTicket.id}`);
      setSelectedTicket(data);
      setMessage({ text: "Response sent to patient", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to send response", type: "error" });
    } finally {
      setSubmittingReply(false);
    }
  }

  const getStatusBadge = (s: string) => {
    switch (s) {
      case "open":
        return "bg-cyan-50 text-cyan-700 border-cyan-200/60";
      case "in_progress":
        return "bg-amber-50 text-amber-700 border-amber-200/60";
      case "resolved":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
      case "closed":
        return "bg-slate-100 text-slate-600 border-slate-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case "high":
        return "bg-rose-50 text-rose-700 border-rose-200/60";
      case "medium":
        return "bg-amber-50 text-amber-700 border-amber-200/60";
      case "low":
        return "bg-slate-100 text-slate-600 border-slate-200";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Support"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Support Desk
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Patient inquiries, pharmacy dispatches, and clinical support tickets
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
        {/* Toolbar Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative w-full sm:w-52">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div className="relative w-full sm:w-52">
            <Flag className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Subject</th>
                <th className="py-3.5 px-3">Patient</th>
                <th className="py-3.5 px-3">Priority</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3">Submitted</th>
                <th className="py-3.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-xs text-ink-muted">
                    No support tickets found matching criteria.
                  </td>
                </tr>
              ) : (
                items.map((t) => {
                  const patientName = `${t.userFirstName || "Patient"} ${t.userLastName || ""}`.trim();
                  return (
                    <tr key={t.id} className="group hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3 font-bold text-xs text-ink-primary">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="size-4 text-accent-brand shrink-0" />
                          <span>{t.subject}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-xs font-bold text-ink-primary">{patientName}</div>
                        <div className="text-[11px] text-ink-muted">{t.userEmail}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${getPriorityBadge(
                            t.priority
                          )}`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${getStatusBadge(
                            t.status
                          )}`}
                        >
                          {t.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-ink-muted">
                        {formatDate(t.createdAt)}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => viewTicket(t.id)}
                          className="px-3 py-1.5 rounded-xl bg-accent-brand/10 text-accent-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
                        >
                          View Thread →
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
        {total > limit && (
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-ink-muted font-medium">
              Showing {items.length} of {total} tickets
            </span>
            <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Ticket Conversation Thread Modal */}
      {selectedTicket && (
        <div
          className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in"
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand">
                  <LifeBuoy className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-ink-primary">
                    {selectedTicket.subject}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Patient: {selectedTicket.userFirstName} {selectedTicket.userLastName} ({selectedTicket.userEmail})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedTicket.status}
                  onChange={(e) => updateTicket(selectedTicket.id, { status: e.target.value })}
                  className="p-1.5 rounded-xl border border-slate-200 text-xs font-bold text-ink-primary bg-slate-50"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>

                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="text-ink-muted hover:text-ink-primary p-1 text-sm font-bold ml-2"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Conversation Messages */}
            <div className="overflow-y-auto flex-1 space-y-4 pr-2">
              {/* Initial message */}
              <div className="p-4 rounded-2xl bg-surface-brand border border-accent-brand/20 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-ink-primary">
                  <span>{selectedTicket.userFirstName} (Patient)</span>
                  <span className="text-[10px] text-ink-muted font-normal">
                    {formatDateTime(selectedTicket.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary whitespace-pre-wrap pt-1">
                  {selectedTicket.message}
                </p>
              </div>

              {/* Replies */}
              {selectedTicket.replies?.map((r) => (
                <div
                  key={r.id}
                  className={`p-4 rounded-2xl border space-y-1 ${
                    r.isAdmin
                      ? "bg-slate-50 border-slate-200 ml-6"
                      : "bg-surface-brand border-accent-brand/20 mr-6"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-ink-primary">
                    <span className="inline-flex items-center gap-1">
                      {r.isAdmin && <ShieldCheck className="size-3.5 text-accent-brand" />}
                      {r.isAdmin ? "ExcelRx Clinical Support" : r.userEmail}
                    </span>
                    <span className="text-[10px] text-ink-muted font-normal">
                      {formatDateTime(r.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary whitespace-pre-wrap pt-1">
                    {r.message}
                  </p>
                </div>
              ))}
            </div>

            {/* Reply Composer */}
            <div className="pt-3 border-t border-slate-100 shrink-0 space-y-3">
              <textarea
                rows={3}
                placeholder="Compose reply to patient..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={sendReply}
                  disabled={submittingReply || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all disabled:opacity-50"
                >
                  <Send className="size-3.5" />
                  <span>{submittingReply ? "Dispatching..." : "Send Response"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
