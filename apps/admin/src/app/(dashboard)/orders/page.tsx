"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { formatDate } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useDebounce } from "@/hooks/use-debounce";
import { formatCurrency } from "@excelrx/utils/client";
import { authActions } from "@/lib/auth-store";
import { getApiUrl } from "@/lib/api-client";
import {
  ShoppingBag,
  Search,
  Download,
  Calendar,
  Filter,
  ArrowUpDown,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
} from "lucide-react";

interface OrderItem {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  total: string;
  subtotal: string;
  vatTotal: string;
  shippingFee: string;
  currency: string;
  createdAt: string;
  userEmail: string;
  userFirstName: string;
  userLastName: string;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const limit = 20;

  const debouncedSearch = useDebounce(search, 500);

  const buildParams = useCallback(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (sortBy) {
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
    }
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    return params;
  }, [statusFilter, debouncedSearch, dateFrom, dateTo, sortBy, sortOrder, page]);

  const fetchOrders = useCallback(() => {
    setLoading(true);
    apiFetch<{ items: OrderItem[]; total: number }>(`/admin/orders?${buildParams()}`)
      .then((data) => {
        setOrders(data.items);
        setTotal(data.total);
      })
      .catch((err: unknown) =>
        setBulkMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  }, [buildParams]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "paid":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
      case "processing":
        return "bg-cyan-50 text-cyan-700 border-cyan-200/60";
      case "dispensed":
      case "shipped":
        return "bg-indigo-50 text-indigo-700 border-indigo-200/60";
      case "delivered":
        return "bg-blue-50 text-blue-700 border-blue-200/60";
      case "cancelled":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "refunded":
        return "bg-rose-50 text-rose-700 border-rose-200/60";
      default:
        return "bg-amber-50 text-amber-700 border-amber-200/60";
    }
  };

  function toggleSort(column: string) {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("desc");
    }
    setPage(0);
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const store = authActions.getState();
      const apiUrl = getApiUrl();
      const res = await window.fetch(`${apiUrl}/admin/orders/export?${buildParams()}`, {
        credentials: "include",
        headers: {
          ...(store.accessToken ? { Authorization: `Bearer ${store.accessToken}` } : {}),
          ...(store.csrfToken ? { "X-CSRF-Token": store.csrfToken } : {}),
        },
      });
      if (!res.ok) throw new Error("Failed to export");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `orders-export-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (_err) {
      setBulkMessage({ text: "Export failed", type: "error" });
    } finally {
      setExporting(false);
    }
  }

  function toggleSelectAll() {
    if (selected.size === orders.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(orders.map((o) => o.id)));
    }
  }

  function toggleSelect(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function handleBulkStatus(status: string) {
    try {
      const res = await apiFetch<{ updated: number }>("/admin/orders/bulk-status", {
        method: "PATCH",
        body: JSON.stringify({ orderIds: Array.from(selected), status }),
      });
      setBulkMessage({ text: `Updated ${res.updated} orders`, type: "success" });
      setSelected(new Set());
      fetchOrders();
    } catch (err: unknown) {
      setBulkMessage({ text: (err as Error).message || "Bulk update failed", type: "error" });
    }
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Support"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">Orders</h2>
          <p className="text-xs text-ink-muted mt-0.5">Manage patient prescriptions and fulfillment</p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-light border border-slate-200 text-xs font-bold text-ink-primary hover:bg-slate-50 transition-all shadow-xs disabled:opacity-50"
        >
          <FileSpreadsheet className="size-4 text-emerald-600" />
          {exporting ? "Exporting..." : "Export CSV"}
        </button>
      </div>

      {/* Alert message */}
      {bulkMessage.text && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold ${
            bulkMessage.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {bulkMessage.type === "success" ? (
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="size-4 text-rose-600 shrink-0" />
          )}
          <span>{bulkMessage.text}</span>
        </div>
      )}

      {/* Main Container */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
        {/* Filters Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <input
              type="search"
              placeholder="Search by order #, email, name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
            />
          </div>

          <div className="relative">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">All Order Statuses</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="processing">Processing</option>
              <option value="dispensed">Dispensed</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          <div className="relative">
            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
            />
          </div>

          <div className="relative">
            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(0);
              }}
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
            />
          </div>
        </div>

        {/* Bulk Action Controls */}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-surface-brand border border-accent-brand/30 animate-fade-in">
            <span className="text-xs font-extrabold text-ink-primary">
              {selected.size} order(s) selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmBulk(true)}
                className="px-3.5 py-1.5 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                Cancel Selected
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="px-3 py-1.5 rounded-xl bg-slate-200/80 text-ink-secondary text-xs font-semibold hover:bg-slate-300 transition-all"
              >
                Deselect All
              </button>
            </div>
          </div>
        )}

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3 w-10">
                  <input
                    type="checkbox"
                    checked={orders.length > 0 && selected.size === orders.length}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                  />
                </th>
                <th className="py-3.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("orderNumber")}
                    className="inline-flex items-center gap-1 hover:text-ink-primary"
                  >
                    Order # <ArrowUpDown className="size-3" />
                  </button>
                </th>
                <th className="py-3.5 px-3">Customer</th>
                <th className="py-3.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("total")}
                    className="inline-flex items-center gap-1 hover:text-ink-primary"
                  >
                    Total <ArrowUpDown className="size-3" />
                  </button>
                </th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("createdAt")}
                    className="inline-flex items-center gap-1 hover:text-ink-primary ml-auto"
                  >
                    Date <ArrowUpDown className="size-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-xs text-ink-muted">
                    No orders match the current filter criteria.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3">
                      <input
                        type="checkbox"
                        checked={selected.has(order.id)}
                        onChange={() => toggleSelect(order.id)}
                        className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                      />
                    </td>
                    <td className="py-3.5 px-3">
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-bold text-ink-primary hover:text-accent-brand transition-colors font-mono text-xs"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="text-xs font-semibold text-ink-primary">
                        {order.userFirstName} {order.userLastName}
                      </div>
                      <div className="text-[11px] text-ink-muted">{order.userEmail}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-extrabold text-ink-primary">
                      {formatCurrency(order.total)}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${getStatusBadge(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs font-medium text-ink-muted">
                      {formatDate(order.createdAt)}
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
              Showing {orders.length} of {total} orders
            </span>
            <Pagination
              page={page}
              total={total}
              limit={limit}
              onPageChange={(p) => setPage(p)}
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmBulk}
        title="Cancel Orders"
        message={`Are you sure you want to cancel ${selected.size} selected order(s)? This action cannot be undone.`}
        variant="danger"
        confirmLabel="Cancel Orders"
        onConfirm={() => {
          setConfirmBulk(false);
          handleBulkStatus("cancelled");
        }}
        onCancel={() => setConfirmBulk(false)}
      />
    </div>
    </AuthGuard>
  );
}
