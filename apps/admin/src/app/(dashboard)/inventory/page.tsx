"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";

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
  quantityBefore: number | null;
  quantityAfter: number;
  reason: string;
  user: string;
}

const PAGE_SIZE = 20;

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>}>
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
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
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
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    const initial = searchParams.get("stockStatus");
    if (initial === "in_stock" || initial === "low_stock" || initial === "out_of_stock") setStockStatus(initial);
    setPage(0);
    loadData(0);
  }, [debouncedSearch, stockStatus]);

  function applySearch() { setPage(0); loadData(0); }

  function openEdit(item: InventoryItem) {
    setEditing(item);
    setForm({ quantity: String(item.quantity), lowStockThreshold: String(item.lowStockThreshold), reason: "" });
    setMessage({ text: "", type: "success" });
  }

  async function save() {
    if (!editing) return;
    const qty = parseInt(form.quantity);
    const threshold = parseInt(form.lowStockThreshold);
    if (isNaN(qty) || qty < 0) { setMessage({ text: "Quantity must be a non-negative number", type: "error" }); return; }
    if (isNaN(threshold) || threshold < 0) { setMessage({ text: "Threshold must be a non-negative number", type: "error" }); return; }
    try {
      await apiFetch(`/admin/inventory/${editing.variantId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: qty, lowStockThreshold: threshold, reason: form.reason }),
      });
      setEditing(null);
      setMessage({ text: "Stock updated", type: "success" });
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to save", type: "error" }); }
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
    if (isNaN(adjustment)) { setMessage({ text: "Adjustment must be a number", type: "error" }); return; }
    setBulkLoading(true);
    const selectedItems = items.filter((i) => selectedIds.has(i.id));
    const promises = selectedItems.map((item) =>
      apiFetch(`/admin/inventory/${item.variantId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: Math.max(0, item.quantity + adjustment), lowStockThreshold: item.lowStockThreshold, reason: `Bulk adjustment: ${adjustment > 0 ? "+" : ""}${adjustment}` }),
      })
    );
    try {
      await Promise.all(promises);
      setBulkOpen(false);
      setBulkAdjustment("");
      setSelectedIds(new Set());
      setMessage({ text: `Updated ${selectedItems.length} items`, type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Bulk update failed", type: "error" });
    } finally {
      setBulkLoading(false);
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Inventory</h2>
        <span className="text-sm text-text-muted">{total} SKUs tracked</span>
      </div>
      <div className="flex items-center gap-3 mb-4">
        <input
          placeholder="Search product, SKU, strength..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applySearch()}
          className="px-3 py-2 border rounded-lg text-sm w-72"
        />
        <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value)} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All statuses</option>
          <option value="in_stock">In stock</option>
          <option value="low_stock">Low stock</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
        <button onClick={applySearch} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Search</button>
      </div>
      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 mb-4">
          <span className="text-sm text-text-muted">{selectedIds.size} selected</span>
          <button onClick={() => setBulkOpen(true)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Bulk Update</button>
          <button onClick={() => setSelectedIds(new Set())} className="px-4 py-2 border rounded-lg text-sm">Clear</button>
        </div>
      )}
      {editing && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <h3 className="font-semibold">Edit Stock — {editing.productName} ({editing.sku})</h3>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <div>
              <label className="block text-xs text-text-muted mb-1">Quantity</label>
              <input type="number" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="px-3 py-2 border rounded-lg text-sm w-full" />
            </div>
            <div>
              <label className="block text-xs text-text-muted mb-1">Low Stock Threshold</label>
              <input type="number" min="0" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} className="px-3 py-2 border rounded-lg text-sm w-full" />
            </div>
          </div>
          <div className="max-w-md">
            <label className="block text-xs text-text-muted mb-1">Reason</label>
            <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reason for adjustment..." className="px-3 py-2 border rounded-lg text-sm w-full h-20 resize-none" />
          </div>
          <div className="flex gap-2">
            <button onClick={save} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Save</button>
            <button onClick={() => setEditing(null)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
          </div>
        </div>
      )}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3 w-10">
                <input type="checkbox" checked={items.length > 0 && selectedIds.size === items.length} onChange={toggleSelectAll} className="rounded border-gray-300" />
              </th>
              <th className="text-left px-5 py-3">Product</th>
              <th className="text-left px-5 py-3">Variant</th>
              <th className="text-left px-5 py-3">SKU</th>
              <th className="text-left px-5 py-3">Quantity</th>
              <th className="text-left px-5 py-3">Threshold</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={8} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={8} className="px-5 py-8 text-center text-text-muted">No inventory records found</td></tr> :
             items.map((i) => (
              <tr key={i.id}>
                <td className="px-5 py-3">
                  <input type="checkbox" checked={selectedIds.has(i.id)} onChange={() => toggleSelect(i.id)} className="rounded border-gray-300" />
                </td>
                <td className="px-5 py-3 font-medium">{i.productName}</td>
                <td className="px-5 py-3 text-text-secondary">{[i.strength, i.packSize].filter(Boolean).join(" · ")}</td>
                <td className="px-5 py-3 font-mono">{i.sku}</td>
                <td className={`px-5 py-3 font-semibold ${i.quantity <= i.lowStockThreshold ? "text-error" : ""}`}>{i.quantity}</td>
                <td className="px-5 py-3 text-text-secondary">{i.lowStockThreshold}</td>
                <td className="px-5 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    i.stockStatus === "out_of_stock" ? "bg-red-100 text-red-800" :
                    i.stockStatus === "low_stock" ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"
                  }`}>
                    {i.stockStatus === "out_of_stock" ? "Out of stock" : i.stockStatus === "low_stock" ? "Low stock" : "In stock"}
                  </span>
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button onClick={() => openEdit(i)} className="text-primary text-xs hover:underline">Edit</button>
                    <button onClick={() => openHistory(i)} className="text-text-muted text-xs hover:underline">History</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={(p) => { setPage(p); loadData(p * PAGE_SIZE); }} />
      {historyOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setHistoryOpen(false)}>
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Stock Adjustment History</h3>
              <button onClick={() => setHistoryOpen(false)} className="text-text-muted hover:text-text text-xl leading-none">&times;</button>
            </div>
            <div className="overflow-y-auto flex-1">
              {historyLoading ? (
                <div className="flex items-center justify-center py-8"><div className="w-8 h-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>
              ) : history.length === 0 ? (
                <p className="text-center text-text-muted py-8">No history available</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-text-muted text-xs uppercase sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2">Date</th>
                      <th className="text-left px-3 py-2">Quantity Change</th>
                      <th className="text-left px-3 py-2">Reason</th>
                      <th className="text-left px-3 py-2">User</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td className="px-3 py-2 text-text-secondary">{new Date(h.date).toLocaleString()}</td>
                        <td className="px-3 py-2 font-medium">{(h.quantityBefore ?? "—")} → {h.quantityAfter}</td>
                        <td className="px-3 py-2 text-text-secondary">{h.reason || "—"}</td>
                        <td className="px-3 py-2 text-text-secondary">{h.user}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
      {bulkOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setBulkOpen(false)}>
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Bulk Update — {selectedIds.size} items</h3>
              <button onClick={() => setBulkOpen(false)} className="text-text-muted hover:text-text text-xl leading-none">&times;</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">Quantity Adjustment (e.g., +100 or -50)</label>
                <input type="text" value={bulkAdjustment} onChange={(e) => setBulkAdjustment(e.target.value)} placeholder="+100" className="px-3 py-2 border rounded-lg text-sm w-full" />
              </div>
              <div className="flex gap-2">
                <button onClick={applyBulkUpdate} disabled={bulkLoading} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light disabled:opacity-50">
                  {bulkLoading ? "Updating..." : "Apply"}
                </button>
                <button onClick={() => setBulkOpen(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
