"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";

interface Log {
  id: string; actorId: string | null; action: string; entityType: string;
  entityId: string | null; newData: unknown; ipAddress: string | null;
  createdAt: string; actorEmail: string | null;
}

export default function AuditLogsPage() {
  const [items, setItems] = useState<Log[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const limit = 50;

  const debouncedSearch = useDebounce(search, 500);

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    if (debouncedSearch) params.set("search", debouncedSearch);
    apiFetch<{ items: Log[]; total: number }>(`/admin/audit-logs?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => console.error("Failed to load audit logs:", (err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, debouncedSearch]);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Audit Logs</h2>

      <div className="bg-white rounded-xl shadow-card p-4 mb-6 flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search by action, entity type, or actor..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          onKeyDown={(e) => e.key === "Enter" && loadData()}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-80 focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <button onClick={loadData} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Search</button>
      </div>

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
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No audit logs found</td></tr> :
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
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
