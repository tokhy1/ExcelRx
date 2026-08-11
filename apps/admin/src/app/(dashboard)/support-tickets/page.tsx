"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Ticket { id: string; userId: string; subject: string; message: string; status: string; priority: string; createdAt: string; userEmail: string; }

export default function SupportTicketsPage() {
  const [items, setItems] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ items: Ticket[] }>("/admin/support-tickets")
      .then((d) => setItems(d.items))
      .catch(console.error).finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Support Tickets</h2>
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Subject</th>
              <th className="text-left px-5 py-3">User</th>
              <th className="text-left px-5 py-3">Priority</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No tickets</td></tr> :
             items.map((t) => (
              <tr key={t.id}>
                <td className="px-5 py-3 font-medium">{t.subject}</td>
                <td className="px-5 py-3 text-text-secondary">{t.userEmail}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${t.priority === "high" ? "bg-red-100 text-red-800" : t.priority === "medium" ? "bg-yellow-100 text-yellow-800" : "bg-gray-100"}`}>{t.priority}</span></td>
                <td className="px-5 py-3"><span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100">{t.status}</span></td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(t.createdAt).toLocaleDateString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
