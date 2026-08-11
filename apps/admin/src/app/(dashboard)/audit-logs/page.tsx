"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Log { id: string; actorId: string | null; action: string; entityType: string; entityId: string | null; newData: any; ipAddress: string | null; createdAt: string; actorEmail: string | null; }

export default function AuditLogsPage() {
  const [items, setItems] = useState<Log[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);

  const fetch = () => {
    setLoading(true);
    apiFetch<{ items: Log[]; total: number }>(`/admin/audit-logs?limit=50&offset=${page * 50}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, [page]);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Audit Logs</h2>
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Action</th>
              <th className="text-left px-5 py-3">Actor</th>
              <th className="text-left px-5 py-3">Entity</th>
              <th className="text-left px-5 py-3">IP</th>
              <th className="text-left px-5 py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.map((l) => (
              <tr key={l.id}>
                <td className="px-5 py-3 font-mono text-xs font-medium">{l.action}</td>
                <td className="px-5 py-3 text-text-secondary">{l.actorEmail || "System"}</td>
                <td className="px-5 py-3 text-text-secondary text-xs">{l.entityType}{l.entityId ? ` (${l.entityId.substring(0, 8)}...)` : ""}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{l.ipAddress || "—"}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(l.createdAt).toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
