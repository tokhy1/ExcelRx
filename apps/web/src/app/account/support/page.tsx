"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";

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
  open: { label: "Open", color: "bg-success/10 text-success" },
  in_progress: { label: "In Progress", color: "bg-primary/10 text-primary" },
  resolved: { label: "Resolved", color: "bg-secondary/10 text-secondary-dark" },
  closed: { label: "Closed", color: "bg-gray-100 text-gray-600" },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: "Low", color: "bg-gray-100 text-gray-600" },
  medium: { label: "Medium", color: "bg-primary/10 text-primary" },
  high: { label: "High", color: "bg-warning/10 text-warning" },
  urgent: { label: "Urgent", color: "bg-error/10 text-error" },
};

export default function SupportPage() {
  return <SupportContent />;
}

function SupportContent() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<TicketWithReplies | null>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [newTicket, setNewTicket] = useState({ subject: "", message: "" });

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
      setError((err as Error).message || "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/support-tickets", {
        method: "POST",
        body: JSON.stringify(newTicket),
      });
      setNewTicket({ subject: "", message: "" });
      setShowForm(false);
      loadTickets();
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to create ticket");
    }
  };

  const loadTicketDetail = async (ticketId: string) => {
    try {
      const data = await apiFetch<TicketWithReplies>(`/support-tickets/${ticketId}`);
      setSelectedTicket({ ...data, replies: data.replies || [] });
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load ticket");
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;
    setError("");
    try {
      await apiFetch(`/support-tickets/${selectedTicket.id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message: replyMessage }),
      });
      setReplyMessage("");
      loadTicketDetail(selectedTicket.id);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to send reply");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading support tickets...</p>
        </div>
      </div>
    );
  }

  if (selectedTicket) {
    const statusConfig = STATUS_CONFIG[selectedTicket.status] ?? STATUS_CONFIG.open!;
    const priorityConfig = PRIORITY_CONFIG[selectedTicket.priority] ?? PRIORITY_CONFIG.medium!;
    return (
      <div className="py-6 lg:py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <button onClick={() => setSelectedTicket(null)} className="text-sm text-primary hover:underline mb-2 block">← Back to Tickets</button>
            <h1 className="font-display text-2xl font-bold text-text-primary">{selectedTicket.subject}</h1>
            <div className="flex items-center gap-2 mt-2">
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}>
                {statusConfig.label}
              </span>
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${priorityConfig.color}`}>
                {priorityConfig.label}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-xs font-bold text-primary">You</span>
            </div>
            <div>
              <p className="text-sm font-medium text-text-primary">You</p>
              <p className="text-xs text-text-muted">
                {new Date(selectedTicket.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
          <p className="text-text-secondary whitespace-pre-wrap">{selectedTicket.message}</p>
        </div>

        {selectedTicket.replies && selectedTicket.replies.length > 0 && (
          <div className="space-y-3">
            {selectedTicket.replies.map((reply) => (
              <div key={reply.id} className={`bg-white rounded-2xl shadow-card p-5 ${reply.isAdmin ? "border-l-4 border-primary" : ""}`}>
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${reply.isAdmin ? "bg-primary/10" : "bg-secondary/10"}`}>
                    <span className={`text-xs font-bold ${reply.isAdmin ? "text-primary" : "text-secondary-dark"}`}>
                      {reply.isAdmin ? "AD" : "You"}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      {reply.isAdmin ? "Support Team" : "You"}
                    </p>
                    <p className="text-xs text-text-muted">
                      {new Date(reply.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>
                <p className="text-text-secondary whitespace-pre-wrap">{reply.message}</p>
              </div>
            ))}
          </div>
        )}

        {selectedTicket.status !== "closed" && (
          <form onSubmit={handleReply} className="bg-white rounded-2xl shadow-card p-5">
            <label className="block text-sm font-medium text-text-secondary mb-2">Add Reply</label>
            <textarea
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={3}
              placeholder="Type your reply..."
              required
            />
            <button type="submit" className="btn-primary mt-3">Send Reply</button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="py-6 lg:py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-text-primary">Support Tickets</h1>
        {!showForm && (
          <button onClick={() => setShowForm(true)} className="btn-primary">
            New Ticket
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>
      )}

      {showForm && (
        <form onSubmit={handleCreateTicket} className="bg-white rounded-2xl shadow-card p-5 mb-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">Subject *</label>
            <input
              type="text"
              value={newTicket.subject}
              onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Brief description of your issue"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">Message *</label>
            <textarea
              value={newTicket.message}
              onChange={(e) => setNewTicket({ ...newTicket, message: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={5}
              placeholder="Describe your issue in detail..."
              required
            />
          </div>
          <div className="flex gap-3">
            <button type="submit" className="btn-primary">Submit Ticket</button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </form>
      )}

      {tickets.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-card p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-primary/5 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <h2 className="font-display text-lg font-bold text-text-primary mb-2">No support tickets</h2>
          <p className="text-text-secondary mb-6">Need help? Create a ticket and our team will assist you.</p>
          <button onClick={() => setShowForm(true)} className="btn-primary inline-flex">
            Create a Ticket
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const statusConfig = STATUS_CONFIG[ticket.status] ?? STATUS_CONFIG.open!;
            const priorityConfig = PRIORITY_CONFIG[ticket.priority] ?? PRIORITY_CONFIG.medium!;
            return (
              <div
                key={ticket.id}
                onClick={() => loadTicketDetail(ticket.id)}
                className="bg-white rounded-2xl shadow-card p-5 hover:shadow-card-hover transition-shadow cursor-pointer"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}>
                        {statusConfig.label}
                      </span>
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${priorityConfig.color}`}>
                        {priorityConfig.label}
                      </span>
                    </div>
                    <h3 className="font-medium text-text-primary truncate">{ticket.subject}</h3>
                    <p className="text-sm text-text-secondary mt-1 line-clamp-2">{ticket.message}</p>
                    <p className="text-xs text-text-muted mt-2">
                      {new Date(ticket.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
