"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { HelpCircle, Plus, ArrowLeft, Send, AlertCircle, MessageSquare } from "lucide-react";

interface Ticket {
  id: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
}

interface Reply {
  id: string;
  ticketId: string;
  userId: string;
  message: string;
  isAdmin: boolean;
  createdAt: string;
}

interface TicketWithReplies extends Ticket {
  replies?: Reply[];
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  open: { label: "Open", color: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  in_progress: { label: "In Progress", color: "bg-accent-brand/10 text-accent-brand border border-accent-brand/20" },
  resolved: { label: "Resolved", color: "bg-slate-100 text-ink-secondary border border-slate-200" },
  closed: { label: "Closed", color: "bg-slate-100 text-ink-muted border border-slate-200" },
};

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<TicketWithReplies | null>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [newTicket, setNewTicket] = useState({ subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Ticket[]>("/support-tickets");
      setTickets(data || []);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load support tickets");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiFetch("/support-tickets", {
        method: "POST",
        body: JSON.stringify(newTicket),
      });
      setNewTicket({ subject: "", message: "" });
      setShowForm(false);
      loadTickets();
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to create support enquiry");
    } finally {
      setSubmitting(false);
    }
  };

  const loadTicketDetail = async (ticketId: string) => {
    try {
      const data = await apiFetch<TicketWithReplies>(`/support-tickets/${ticketId}`);
      setSelectedTicket({ ...data, replies: data.replies || [] });
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load ticket conversation");
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;
    setError("");
    setSubmitting(true);
    try {
      await apiFetch(`/support-tickets/${selectedTicket.id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message: replyMessage }),
      });
      setReplyMessage("");
      loadTicketDetail(selectedTicket.id);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to send message reply");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading support enquiries...</p>
        </div>
      </div>
    );
  }

  if (selectedTicket) {
    const statusConfig = STATUS_CONFIG[selectedTicket.status] ?? STATUS_CONFIG.open!;
    return (
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
          <button
            type="button"
            onClick={() => setSelectedTicket(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand hover:underline mb-4 cursor-pointer"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to All Enquiries</span>
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink-primary">
              {selectedTicket.subject}
            </h1>
            <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${statusConfig.color}`}>
              {statusConfig.label}
            </span>
          </div>
        </div>

        {/* Initial message */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span className="font-bold text-ink-primary">You (Original Message)</span>
            <span>{new Date(selectedTicket.createdAt).toLocaleDateString("en-GB")}</span>
          </div>
          <p className="text-sm text-ink-secondary whitespace-pre-wrap leading-relaxed">
            {selectedTicket.message}
          </p>
        </div>

        {/* Replies */}
        {selectedTicket.replies?.map((r) => (
          <div
            key={r.id}
            className={`rounded-3xl border p-6 shadow-sm space-y-2 ${
              r.isAdmin
                ? "border-accent-brand/30 bg-accent-brand/5"
                : "border-slate-200 bg-surface-light"
            }`}
          >
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className={`font-bold ${r.isAdmin ? "text-accent-brand" : "text-ink-primary"}`}>
                {r.isAdmin ? "Excel Rx Clinical Support Team" : "You"}
              </span>
              <span>{new Date(r.createdAt).toLocaleDateString("en-GB")}</span>
            </div>
            <p className="text-sm text-ink-secondary whitespace-pre-wrap leading-relaxed">
              {r.message}
            </p>
          </div>
        ))}

        {selectedTicket.status !== "closed" && (
          <form onSubmit={handleReply} className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm space-y-4">
            <label className="block text-xs font-extrabold text-ink-primary uppercase tracking-wider">
              Send a Reply
            </label>
            <textarea
              rows={3}
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder="Type your clinical question or message..."
              required
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand p-4 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                <Send className="size-4 mr-1.5" />
                <span>{submitting ? "Sending..." : "Send Reply"}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Clinical Support
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
              Patient Enquiries
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Direct communication channel with our pharmacy and clinical prescribing team.
            </p>
          </div>
          {!showForm && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setShowForm(true)}
              className="self-start sm:self-auto"
            >
              <Plus className="size-4 mr-1.5" />
              <span>New Enquiry</span>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreateTicket} className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-5">
          <h2 className="text-lg font-extrabold text-ink-primary pb-4 border-b border-slate-100">
            Submit New Patient Enquiry
          </h2>

          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={newTicket.subject}
              onChange={(e) => setNewTicket((p) => ({ ...p, subject: e.target.value }))}
              placeholder="e.g. Question about my prescription dosage"
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Message <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={5}
              required
              value={newTicket.message}
              onChange={(e) => setNewTicket((p) => ({ ...p, message: e.target.value }))}
              placeholder="Provide full details so our pharmacists can assist you..."
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand p-4 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button type="button" variant="outline" size="md" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Enquiry"}
            </Button>
          </div>
        </form>
      )}

      {tickets.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center space-y-4 shadow-sm">
          <MessageSquare className="size-12 text-ink-muted mx-auto opacity-40" />
          <h2 className="text-xl font-extrabold text-ink-primary">No enquiries on record</h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            Need help with a consultation, order, or medicine? Send our clinical team a secure message.
          </p>
          <Button type="button" variant="primary" size="md" onClick={() => setShowForm(true)}>
            <Plus className="size-4 mr-1.5" />
            <span>Create Enquiry</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => {
            const statusConfig = STATUS_CONFIG[t.status] ?? STATUS_CONFIG.open!;
            return (
              <div
                key={t.id}
                onClick={() => loadTicketDetail(t.id)}
                className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm hover:border-accent-brand hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <h3 className="text-sm font-extrabold text-ink-primary truncate">{t.subject}</h3>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${statusConfig.color}`}>
                      {statusConfig.label}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary line-clamp-1">{t.message}</p>
                  <p className="text-[11px] text-ink-muted">
                    {new Date(t.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>

                <Button type="button" variant="outline" size="sm" className="shrink-0">
                  View Conversation
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
