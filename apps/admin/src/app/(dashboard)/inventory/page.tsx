"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";
import {
  Package,
  Search,
  Filter,
  Layers,
  History,
  Edit,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Boxes,
} from "lucide-react";

interface InventoryItem {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  strength: string | null;
  packSize: string | null;
  quantity: number;
  lowStockThreshold: number;
  updatedAt: string;
  stockStatus: "in_stock" | "low_stock" | "out_of_stock";
}

interface StockHistoryEntry {
  id: string;
  date: string;
  delta: number;
  quantityBefore: number | null;
  quantityAfter: number;
  reason: string | null;
  sourceType: string | null;
  user: string;
}

const PAGE_SIZE = 20;

export default function InventoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-80">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
        </div>
      }
    >
      <InventoryContent />
    </Suspense>
  );
}

function InventoryContent() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stockStatus, setStockStatus] = useState("");
  const [page, setPage] = useState(0);
  const searchParams = useSearchParams();
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState({ quantity: "", lowStockThreshold: "", reason: "" });
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<StockHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkAdjustment, setBulkAdjustment] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);

  const debouncedSearch = useDebounce(search, 500);

  const loadData = (offset = page * PAGE_SIZE) => {
    setLoading(true);
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (stockStatus) params.set("stockStatus", stockStatus);
    apiFetch<{ items: InventoryItem[]; total: number }>(`/admin/inventory?${params}`)
      .then((d) => {
        setItems(d.items);
        setTotal(d.total);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const initial = searchParams.get("stockStatus");
    if (initial === "in_stock" || initial === "low_stock" || initial === "out_of_stock") {
      setStockStatus(initial);
    }
    setPage(0);
    loadData(0);
  }, [debouncedSearch, stockStatus]);

  function openEdit(item: InventoryItem) {
    setEditing(item);
    setForm({
      quantity: String(item.quantity),
      lowStockThreshold: String(item.lowStockThreshold),
      reason: "",
    });
    setMessage({ text: "", type: "success" });
  }

  async function save() {
    if (!editing) return;
    const qty = parseInt(form.quantity);
    const threshold = parseInt(form.lowStockThreshold);
    if (isNaN(qty) || qty < 0) {
      setMessage({ text: "Quantity must be a non-negative number", type: "error" });
      return;
    }
    if (isNaN(threshold) || threshold < 0) {
      setMessage({ text: "Threshold must be a non-negative number", type: "error" });
      return;
    }
    try {
      await apiFetch(`/admin/inventory/${editing.variantId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: qty, lowStockThreshold: threshold, reason: form.reason }),
      });
      setEditing(null);
      setMessage({ text: "Stock updated successfully", type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save", type: "error" });
    }
  }

  async function openHistory(item: InventoryItem) {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistory([]);
    try {
      const data = await apiFetch<StockHistoryEntry[]>(`/admin/inventory/${item.variantId}/history`);
      setHistory(data);
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to load history", type: "error" });
    } finally {
      setHistoryLoading(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  }

  async function applyBulkUpdate() {
    const adjustment = parseInt(bulkAdjustment);
    if (isNaN(adjustment)) {
      setMessage({ text: "Adjustment must be a number", type: "error" });
      return;
    }
    setBulkLoading(true);
    const selectedItems = items.filter((i) => selectedIds.has(i.id));
    const promises = selectedItems.map((item) =>
      apiFetch(`/admin/inventory/${item.variantId}`, {
        method: "PATCH",
        body: JSON.stringify({
          quantity: Math.max(0, item.quantity + adjustment),
          lowStockThreshold: item.lowStockThreshold,
          reason: `Bulk adjustment: ${adjustment > 0 ? "+" : ""}${adjustment}`,
        }),
      })
    );
    try {
      await Promise.all(promises);
      setBulkOpen(false);
      setBulkAdjustment("");
      setSelectedIds(new Set());
      setMessage({ text: `Updated ${selectedItems.length} inventory items`, type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Bulk update failed", type: "error" });
    } finally {
      setBulkLoading(false);
    }
  }

  const getStockBadge = (status: string) => {
    switch (status) {
      case "out_of_stock":
        return "bg-rose-50 text-rose-700 border-rose-200/60";
      case "low_stock":
        return "bg-amber-50 text-amber-700 border-amber-200/60";
      default:
        return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
    }
  };

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Pharmacist"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">Inventory</h2>
          <p className="text-xs text-ink-muted mt-0.5">{total} medicine SKUs currently tracked in dispensary</p>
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
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <input
              type="search"
              placeholder="Search product name, SKU code, dosage..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
            />
          </div>

          <div className="relative w-full sm:w-56">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
            <select
              value={stockStatus}
              onChange={(e) => setStockStatus(e.target.value)}
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">All Stock Levels</option>
              <option value="in_stock">In Stock (Normal)</option>
              <option value="low_stock">Low Stock (At Threshold)</option>
              <option value="out_of_stock">Out of Stock (Depleted)</option>
            </select>
          </div>
        </div>

        {/* Bulk Selection Bar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center justify-between p-4 rounded-2xl bg-surface-brand border border-accent-brand/30 animate-fade-in">
            <span className="text-xs font-extrabold text-ink-primary">
              {selectedIds.size} SKU item(s) selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBulkOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                Bulk Adjust
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-3.5 py-1.5 rounded-xl bg-slate-200/80 text-ink-secondary text-xs font-semibold hover:bg-slate-300 transition-all"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Edit stock drawer */}
        {editing && (
          <div className="rounded-3xl border border-accent-brand/30 bg-surface-brand p-6 shadow-md space-y-4 animate-slide-up">
            <h3 className="text-base font-extrabold text-ink-primary">
              Stock Modification — {editing.productName} ({editing.sku})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  On-Hand Quantity *
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-bold text-ink-primary focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Low Stock Alert Threshold *
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-bold text-ink-primary focus:border-accent-brand focus:outline-none"
                />
              </div>
            </div>

            <div className="max-w-lg">
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Reason for Adjustment (Audit log entry)
              </label>
              <textarea
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="e.g. Shipment received from wholesaler, damaged pack write-off..."
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none resize-none"
                rows={2}
              />
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={save}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                Save Adjustment
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all"
              >
                Cancel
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
                    checked={items.length > 0 && selectedIds.size === items.length}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                  />
                </th>
                <th className="py-3.5 px-3">Product</th>
                <th className="py-3.5 px-3">Variant</th>
                <th className="py-3.5 px-3">SKU</th>
                <th className="py-3.5 px-3 text-center">Available Stock</th>
                <th className="py-3.5 px-3 text-center">Threshold</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-xs text-ink-muted">
                    No inventory items found matching your filters.
                  </td>
                </tr>
              ) : (
                items.map((i) => (
                  <tr key={i.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(i.id)}
                        onChange={() => toggleSelect(i.id)}
                        className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                      />
                    </td>
                    <td className="py-3.5 px-3 font-bold text-xs text-ink-primary">
                      {i.productName}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-secondary">
                      {[i.strength, i.packSize].filter(Boolean).join(" · ") || "Standard"}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs text-ink-muted">{i.sku}</td>
                    <td className="py-3.5 px-3 text-center font-extrabold text-xs text-ink-primary">
                      {i.quantity}
                    </td>
                    <td className="py-3.5 px-3 text-center text-xs text-ink-muted">
                      {i.lowStockThreshold}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${getStockBadge(
                          i.stockStatus
                        )}`}
                      >
                        {i.stockStatus.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(i)}
                          className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                          title="Adjust Stock"
                        >
                          <Edit className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openHistory(i)}
                          className="p-1.5 rounded-lg text-accent-brand hover:bg-cyan-50 transition-colors"
                          title="View History"
                        >
                          <History className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > PAGE_SIZE && (
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-ink-muted font-medium">
              Showing {items.length} of {total} inventory SKUs
            </span>
            <Pagination
              page={page}
              limit={PAGE_SIZE}
              total={total}
              onPageChange={(p) => {
                setPage(p);
                loadData(p * PAGE_SIZE);
              }}
            />
          </div>
        )}
      </div>

      {/* Edit Inventory Modal */}
      {editing && (
        <div
          className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in"
          onClick={() => setEditing(null)}
        >
          <div
            className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-ink-primary">Adjust Inventory</h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  {editing.productName} {editing.strength ? `(${editing.strength})` : ""} — {editing.sku}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-ink-muted hover:text-ink-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Stock On Hand (Physical Count) *
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.quantity}
                  onChange={(e) => setForm((prev) => ({ ...prev, quantity: e.target.value }))}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Low Stock Alert Threshold *
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm((prev) => ({ ...prev, lowStockThreshold: e.target.value }))}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Reason for Adjustment (Audit Trail)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Routine delivery restock, Damaged batch write-off"
                  value={form.reason}
                  onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                Save Adjustment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyOpen && (
        <div
          className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <History className="size-5 text-accent-brand" />
                <h3 className="text-base font-extrabold text-ink-primary">Stock Movement Ledger</h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-ink-muted hover:text-ink-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {historyLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin" />
                </div>
              ) : history.length === 0 ? (
                <p className="text-center text-xs text-ink-muted py-12">
                  No stock history logged for this SKU variant.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-ink-muted font-bold uppercase sticky top-0 bg-surface-light">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Delta</th>
                      <th className="py-2.5 px-3">Balance</th>
                      <th className="py-2.5 px-3">Source</th>
                      <th className="py-2.5 px-3">Reason</th>
                      <th className="py-2.5 px-3">Actor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.map((h) => {
                      const isPositive = h.delta > 0;
                      const isNegative = h.delta < 0;
                      return (
                        <tr key={h.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-2.5 px-3 text-ink-muted whitespace-nowrap">
                            {new Date(h.date).toLocaleString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                                isPositive
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : isNegative
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {isPositive ? `+${h.delta}` : h.delta}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-ink-primary whitespace-nowrap">
                            {h.quantityBefore ?? 0} → {h.quantityAfter}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                              {h.sourceType?.replace(/_/g, " ") || "adjustment"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-ink-secondary max-w-xs truncate" title={h.reason || ""}>
                            {h.reason || "—"}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-ink-primary text-[11px] whitespace-nowrap">
                            {h.user}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Update Modal */}
      {bulkOpen && (
        <div
          className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in"
          onClick={() => setBulkOpen(false)}
        >
          <div
            className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-ink-primary">
                Bulk Adjust — {selectedIds.size} SKUs
              </h3>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="text-ink-muted hover:text-ink-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Quantity Delta (e.g. +50 or -10)
                </label>
                <input
                  type="text"
                  placeholder="+50"
                  value={bulkAdjustment}
                  onChange={(e) => setBulkAdjustment(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyBulkUpdate}
                disabled={bulkLoading}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all disabled:opacity-50"
              >
                {bulkLoading ? "Updating..." : "Apply Bulk Adjust"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
