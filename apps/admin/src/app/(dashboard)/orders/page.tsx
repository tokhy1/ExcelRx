"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useDebounce } from "@/hooks/use-debounce";
import { ORDER_STATUS_COLORS, formatCurrency } from "@excelrx/utils/client";
import { authActions } from "@/lib/auth-store";
import { getApiUrl } from "@/lib/api-client";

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
  const [bulkMessage, setBulkMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const limit = 20;

  const debouncedSearch = useDebounce(search, 500);

  const buildParams = useCallback(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (sortBy) { params.set("sortBy", sortBy); params.set("sortOrder", sortOrder); }
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    return params;
  }, [statusFilter, debouncedSearch, dateFrom, dateTo, sortBy, sortOrder, page]);

  const fetchOrders = useCallback(() => {
    setLoading(true);
    apiFetch<{ items: OrderItem[]; total: number }>(`/admin/orders?${buildParams()}`)
      .then((data) => { setOrders(data.items); setTotal(data.total); })
      .catch((err: unknown) => setBulkMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  }, [buildParams]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const statusColor = (status: string) => ORDER_STATUS_COLORS[status] || ORDER_STATUS_COLORS.default;

  function toggleSort(column: string) {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("desc");
    }
    setPage(0);
  }

  const sortArrow = (column: string) => {
    if (sortBy !== column) return "";
    return sortOrder === "asc" ? " ↑" : " ↓";
  };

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
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "orders.csv";
      a.click();
      URL.revokeObjectURL(url);
      setBulkMessage({ text: "CSV exported successfully", type: "success" });
    } catch (err: unknown) {
      setBulkMessage({ text: (err as Error).message || "Failed to export", type: "error" });
    } finally {
      setExporting(false);
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selected.size === orders.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(orders.map((o) => o.id)));
    }
  }

  async function bulkCancel() {
    setConfirmBulk(false);
    try {
      await apiFetch("/admin/orders/bulk-status", {
        method: "PATCH",
        body: JSON.stringify({ ids: [...selected], status: "cancelled" }),
      });
      setBulkMessage({ text: `${selected.size} order(s) cancelled`, type: "success" });
      setSelected(new Set());
      fetchOrders();
    } catch (err: unknown) {
      setBulkMessage({ text: (err as Error).message || "Failed to cancel orders", type: "error" });
    }
  }

  return (
    <div>
      <ConfirmDialog
        open={confirmBulk}
        title="Cancel Orders"
        message={`Are you sure you want to cancel ${selected.size} selected order(s)? This action cannot be undone.`}
        variant="danger"
        confirmLabel="Cancel Orders"
        onConfirm={bulkCancel}
        onCancel={() => setConfirmBulk(false)}
      />

      <h2 className="text-2xl font-bold text-text-primary mb-6">Orders</h2>

      {bulkMessage.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${bulkMessage.type === "error" ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>
          {bulkMessage.text}
          <button onClick={() => setBulkMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-4 mb-6">
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Search order number..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            onKeyDown={(e) => e.key === "Enter" && fetchOrders()}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">All Statuses</option>
            <option value="payment_pending">Payment Pending</option>
            <option value="paid">Paid</option>
            <option value="processing">Processing</option>
            <option value="dispensed">Dispensed</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
            <option value="payment_failed">Payment Failed</option>
          </select>
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(0); }} className="px-3 py-2 border border-gray-200 rounded-lg text-sm" placeholder="From" />
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(0); }} className="px-3 py-2 border border-gray-200 rounded-lg text-sm" placeholder="To" />
          <button onClick={fetchOrders} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Search</button>
          <button onClick={exportCsv} disabled={exporting} className="px-4 py-2 border border-primary text-primary text-sm rounded-lg hover:bg-primary/5 disabled:opacity-50 transition-colors">{exporting ? "Exporting..." : "Export CSV"}</button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 mb-4 flex items-center justify-between">
          <span className="text-sm font-medium">{selected.size} order(s) selected</span>
          <button onClick={() => setConfirmBulk(true)} className="px-4 py-1.5 bg-error text-white text-sm rounded-lg hover:bg-error/90 transition-colors">Cancel Orders</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-text-muted text-xs uppercase">
              <tr>
                <th className="text-left px-5 py-3 w-10">
                  <input type="checkbox" checked={orders.length > 0 && selected.size === orders.length} onChange={toggleSelectAll} className="rounded" />
                </th>
                <th className="text-left px-5 py-3 cursor-pointer select-none" onClick={() => toggleSort("orderNumber")}>Order #{sortArrow("orderNumber")}</th>
                <th className="text-left px-5 py-3">Customer</th>
                <th className="text-left px-5 py-3 cursor-pointer select-none" onClick={() => toggleSort("total")}>Total{sortArrow("total")}</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-left px-5 py-3 cursor-pointer select-none" onClick={() => toggleSort("createdAt")}>Date{sortArrow("createdAt")}</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-text-muted">No orders found</td></tr>
              ) : orders.map((order) => (
                <tr key={order.id} className={`hover:bg-gray-50 ${selected.has(order.id) ? "bg-primary/5" : ""}`}>
                  <td className="px-5 py-3">
                    <input type="checkbox" checked={selected.has(order.id)} onChange={() => toggleSelect(order.id)} className="rounded" />
                  </td>
                  <td className="px-5 py-3">
                    <Link href={`/orders/${order.id}`} className="text-primary hover:underline font-mono text-xs">{order.orderNumber}</Link>
                  </td>
                  <td className="px-5 py-3 text-text-secondary">{order.userFirstName} {order.userLastName}</td>
                  <td className="px-5 py-3 font-medium">{formatCurrency(order.total, order.currency)}</td>
                  <td className="px-5 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(order.status)}`}>{order.status}</span>
                  </td>
                  <td className="px-5 py-3 text-text-muted text-xs">{new Date(order.createdAt).toLocaleDateString("en-GB")}</td>
                  <td className="px-5 py-3 text-right">
                    <Link href={`/orders/${order.id}`} className="text-primary text-xs hover:underline font-medium">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
