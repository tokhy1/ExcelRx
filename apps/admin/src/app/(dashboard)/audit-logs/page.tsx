"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { formatDateTime } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";
import {
  ShieldAlert,
  Search,
  Activity,
  User,
  Layers,
  Terminal,
} from "lucide-react";

interface Log {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  newData: unknown;
  ipAddress: string | null;
  createdAt: string;
  actorEmail: string | null;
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
      .then((d) => {
        setItems(d.items);
        setTotal(d.total);
      })
      .catch((err: unknown) =>
        console.error("Failed to load audit logs:", (err as Error).message)
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [page, debouncedSearch]);

  const getActionBadge = (action: string) => {
    if (action.includes("delete") || action.includes("reject")) {
      return "bg-rose-50 text-rose-700 border-rose-200/60";
    }
    if (action.includes("create") || action.includes("approve")) {
      return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
    }
    if (action.includes("update") || action.includes("patch")) {
      return "bg-cyan-50 text-cyan-700 border-cyan-200/60";
    }
    return "bg-slate-100 text-slate-700 border-slate-200";
  };

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">Audit Trail</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Immutable regulatory compliance log for clinical and administrative actions
          </p>
        </div>
      </div>

      {/* Main Card Container */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
        {/* Search Toolbar */}
        <div className="relative max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
          <input
            type="search"
            placeholder="Filter by action keyword, entity type, staff email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
          />
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Action</th>
                <th className="py-3.5 px-3">Actor / Staff</th>
                <th className="py-3.5 px-3">Target Entity</th>
                <th className="py-3.5 px-3">IP Address</th>
                <th className="py-3.5 px-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-xs text-ink-muted">
                    No audit records match your query.
                  </td>
                </tr>
              ) : (
                items.map((l) => (
                  <tr key={l.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${getActionBadge(
                          l.action
                        )}`}
                      >
                        {l.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="text-xs font-bold text-ink-primary flex items-center gap-1.5">
                        <User className="size-3.5 text-accent-brand" />
                        <span>{l.actorEmail || "System Automation"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-secondary">
                      <span className="font-semibold">{l.entityType}</span>
                      {l.entityId && (
                        <span className="text-ink-muted font-mono ml-1">
                          ({l.entityId.substring(0, 8)}...)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs text-ink-muted">
                      {l.ipAddress || "Internal"}
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs text-ink-muted">
                      {formatDateTime(l.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > limit && (
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-ink-muted font-medium">
              Showing {items.length} of {total} audit records
            </span>
            <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
    </AuthGuard>
  );
}
