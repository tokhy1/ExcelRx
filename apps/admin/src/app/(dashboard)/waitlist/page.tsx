"use client";

import { useEffect, useState } from "react";
import { apiFetch, getApiUrl } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { authActions } from "@/lib/auth-store";
import { Pagination } from "@/components/pagination";
import { formatDate } from "@/lib/format";
import {
  Clock,
  Download,
  Filter,
  CheckCircle2,
  AlertCircle,
  Mail,
  Users,
} from "lucide-react";

interface WaitlistEntry {
  id: string;
  email: string;
  status: string;
  ipAddress: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export default function WaitlistPage() {
  const [items, setItems] = useState<WaitlistEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [exporting, setExporting] = useState(false);
  const limit = 50;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    if (statusFilter) params.set("status", statusFilter);
    apiFetch<{ items: WaitlistEntry[]; total: number }>(`/admin/waitlist?${params}`)
      .then((d) => {
        setItems(d.items);
        setTotal(d.total);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load waitlist", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [page, statusFilter]);

  async function exportCsv() {
    setExporting(true);
    try {
      const store = authActions.getState();
      const apiUrl = getApiUrl();
      const res = await window.fetch(`${apiUrl}/admin/waitlist/export`, {
        credentials: "include",
        headers: {
          ...(store.accessToken ? { Authorization: `Bearer ${store.accessToken}` } : {}),
          ...(store.csrfToken ? { "X-CSRF-Token": store.csrfToken } : {}),
        },
      });
      if (!res.ok) throw new Error("Failed to export");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `excelrx-waitlist-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage({ text: "Waitlist CSV exported successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to export CSV", type: "error" });
    } finally {
      setExporting(false);
    }
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Early Access Waitlist
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Prospective patient queue ({total} total registrations)
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs disabled:opacity-50"
        >
          <Download className="size-4" />
          <span>{exporting ? "Exporting CSV..." : "Export CSV"}</span>
        </button>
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
        {/* Filter bar */}
        <div className="flex items-center gap-3 max-w-xs">
          <div className="relative w-full">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">All Registrations</option>
              <option value="verified">Verified Email</option>
              <option value="pending">Pending Verification</option>
            </select>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Subscriber Email</th>
                <th className="py-3.5 px-3">Verification Status</th>
                <th className="py-3.5 px-3">Verified At</th>
                <th className="py-3.5 px-3 text-right">Registered Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-16 text-center text-xs text-ink-muted">
                    No waitlist subscribers found.
                  </td>
                </tr>
              ) : (
                items.map((w) => (
                  <tr key={w.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-xs text-ink-primary flex items-center gap-2">
                        <Mail className="size-4 text-accent-brand shrink-0" />
                        <span>{w.email}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                          w.status === "verified"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {w.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-muted">
                      {w.verifiedAt ? formatDate(w.verifiedAt) : "—"}
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs font-medium text-ink-muted">
                      {formatDate(w.createdAt)}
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
              Showing {items.length} of {total} waitlist entries
            </span>
            <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
    </AuthGuard>
  );
}
