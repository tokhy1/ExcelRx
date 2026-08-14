"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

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

const PAGE_SIZE = 20;

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stockStatus, setStockStatus] = useState("");
  const [page, setPage] = useState(0);
  const searchParams = useSearchParams();
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState({ quantity: "", lowStockThreshold: "" });
  const [message, setMessage] = useState("");

  const fetch = (offset = page * PAGE_SIZE) => {
    setLoading(true);
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
    if (search) params.set("search", search);
    if (stockStatus) params.set("stockStatus", stockStatus);
    apiFetch<{ items: InventoryItem[]; total: number }>(`/admin/inventory?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    const initial = searchParams.get("stockStatus");
    if (initial === "in_stock" || initial === "low_stock" || initial === "out_of_stock") setStockStatus(initial);
    fetch(0);
  }, [search, stockStatus]);

  function applySearch() { setPage(0); fetch(0); }

  function openEdit(item: InventoryItem) {
    setEditing(item);
    setForm({ quantity: String(item.quantity), lowStockThreshold: String(item.lowStockThreshold) });
    setMessage("");
  }

  async function save() {
    if (!editing) return;
    setMessage("");
    try {
      await apiFetch(`/admin/inventory/${editing.variantId}`, {
        method: "PATCH",
        body: JSON.stringify({
          quantity: form.quantity ? parseInt(form.quantity) : undefined,
          lowStockThreshold: form.lowStockThreshold ? parseInt(form.lowStockThreshold) : undefined,
        }),
      });
      setEditing(null);
      fetch();
    } catch (err: any) { setMessage(err.message); }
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
      {message && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-red-50 text-error">{message}</div>}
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
            {loading ? <tr><td colSpan={7} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={7} className="px-5 py-8 text-center text-text-muted">No inventory records found</td></tr> :
             items.map((i) => (
              <tr key={i.id}>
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
                  <button onClick={() => openEdit(i)} className="text-primary text-xs hover:underline">Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-text-muted">Page {page + 1} of {pages}</span>
          <div className="flex gap-2">
            <button disabled={page === 0} onClick={() => { const p = page - 1; setPage(p); fetch(p * PAGE_SIZE); }} className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40">Prev</button>
            <button disabled={page >= pages - 1} onClick={() => { const p = page + 1; setPage(p); fetch(p * PAGE_SIZE); }} className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
