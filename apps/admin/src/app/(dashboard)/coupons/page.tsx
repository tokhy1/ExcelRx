"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";

interface Coupon {
  id: string; code: string; type: string; value: string; minOrder: string;
  maxUses: number | null; currentUses: number; isActive: number;
  expiresAt: string | null; createdAt: string;
}

export default function CouponsPage() {
  const [items, setItems] = useState<Coupon[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ code: "", type: "percentage", value: "", minOrder: "", maxUses: "", expiresAt: "" });
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [page, setPage] = useState(0);
  const limit = 20;

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());
    apiFetch<{ items: Coupon[]; total: number }>(`/admin/coupons?${params}`)
      .then((d) => { setItems(d.items); setTotal(d.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page]);

  async function save() {
    if (!form.code.trim()) { setMessage({ text: "Code is required", type: "error" }); return; }
    const val = parseFloat(form.value);
    if (isNaN(val) || val <= 0) { setMessage({ text: "Value must be a positive number", type: "error" }); return; }

    try {
      const payload = {
        code: form.code.toUpperCase(),
        type: form.type,
        value: val,
        minOrder: form.minOrder ? (parseFloat(form.minOrder) || 0) : undefined,
        maxUses: form.maxUses ? (parseInt(form.maxUses) || 0) : undefined,
        expiresAt: form.expiresAt || undefined,
      };

      if (editingId) {
        await apiFetch(`/admin/coupons/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
        setMessage({ text: "Coupon updated", type: "success" });
      } else {
        await apiFetch("/admin/coupons", { method: "POST", body: JSON.stringify(payload) });
        setMessage({ text: "Coupon created", type: "success" });
      }
      resetForm();
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
  }

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ code: "", type: "percentage", value: "", minOrder: "", maxUses: "", expiresAt: "" });
  }

  function startEdit(coupon: Coupon) {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      minOrder: coupon.minOrder || "",
      maxUses: coupon.maxUses?.toString() || "",
      expiresAt: coupon.expiresAt ? (new Date(coupon.expiresAt).toISOString().split("T")[0] ?? "") : "",
    });
    setShowForm(true);
  }

  async function toggleActive(coupon: Coupon) {
    try {
      await apiFetch(`/admin/coupons/${coupon.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: coupon.isActive ? 0 : 1 }),
      });
      setMessage({ text: `Coupon ${coupon.isActive ? "deactivated" : "activated"}`, type: "success" });
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
  }

  function confirmDelete(id: string, code: string) {
    setConfirmDialog({
      open: true,
      title: "Delete Coupon",
      message: `Are you sure you want to delete coupon "${code}"? This action cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/coupons/${id}`, { method: "DELETE" });
          setMessage({ text: "Coupon deleted", type: "success" });
          loadData();
        } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to delete", type: "error" }); }
      },
    });
  }

  return (
    <div>
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Coupons</h2>
        <button onClick={() => showForm ? resetForm() : setShowForm(true)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">
          {showForm ? "Cancel" : "New Coupon"}
        </button>
      </div>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <h3 className="text-base font-semibold">{editingId ? "Edit Coupon" : "New Coupon"}</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="coupon-code" className="text-xs text-text-muted block mb-1">Code *</label>
              <input id="coupon-code" placeholder="SUMMER2024" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm uppercase" />
            </div>
            <div>
              <label htmlFor="coupon-type" className="text-xs text-text-muted block mb-1">Type</label>
              <select id="coupon-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
                <option value="percentage">Percentage</option>
                <option value="fixed_amount">Fixed Amount</option>
              </select>
            </div>
            <div>
              <label htmlFor="coupon-value" className="text-xs text-text-muted block mb-1">Value *</label>
              <input id="coupon-value" type="number" step="0.01" placeholder={form.type === "percentage" ? "10" : "5.00"} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="coupon-min" className="text-xs text-text-muted block mb-1">Min Order (£)</label>
              <input id="coupon-min" type="number" step="0.01" placeholder="0.00" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="coupon-max" className="text-xs text-text-muted block mb-1">Max Uses</label>
              <input id="coupon-max" type="number" placeholder="Unlimited" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="coupon-expires" className="text-xs text-text-muted block mb-1">Expires</label>
              <input id="coupon-expires" type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={save} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">{editingId ? "Update" : "Create"}</button>
            {editingId && <button onClick={resetForm} className="px-4 py-2 border border-gray-200 text-sm rounded-lg hover:bg-gray-50 transition-colors">Cancel Edit</button>}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Code</th>
              <th className="text-left px-5 py-3">Type</th>
              <th className="text-left px-5 py-3">Value</th>
              <th className="text-left px-5 py-3">Usage</th>
              <th className="text-left px-5 py-3">Expires</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={7} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={7} className="px-5 py-8 text-center text-text-muted">No coupons yet</td></tr> :
             items.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3 font-mono font-medium">{c.code}</td>
                <td className="px-5 py-3">{c.type === "percentage" ? "Percentage" : "Fixed"}</td>
                <td className="px-5 py-3">{c.type === "percentage" ? `${c.value}%` : `£${(() => { const val = parseFloat(c.value); return isNaN(val) ? "0.00" : val.toFixed(2); })()}`}</td>
                <td className="px-5 py-3">{c.currentUses}/{c.maxUses || "∞"}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("en-GB") : "Never"}</td>
                <td className="px-5 py-3">
                  <button
                    onClick={() => toggleActive(c)}
                    className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${c.isActive ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-red-100 text-red-800 hover:bg-red-200"}`}
                  >
                    {c.isActive ? "Active" : "Inactive"}
                  </button>
                </td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button onClick={() => startEdit(c)} className="text-primary text-xs hover:underline font-medium">Edit</button>
                  <button onClick={() => confirmDelete(c.id, c.code)} className="text-error text-xs hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
