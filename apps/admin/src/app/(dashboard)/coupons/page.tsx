"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Coupon { id: string; code: string; type: string; value: string; minOrder: string; maxUses: number | null; currentUses: number; isActive: number; expiresAt: string | null; }

export default function CouponsPage() {
  const [items, setItems] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: "", type: "percentage", value: "", minOrder: "", maxUses: "", expiresAt: "" });
  const [message, setMessage] = useState("");

  const fetch = () => {
    apiFetch<{ items: Coupon[] }>("/admin/coupons")
      .then((d) => setItems(d.items))
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, []);

  async function create() {
    setMessage("");
    try {
      await apiFetch("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: form.code,
          type: form.type,
          value: parseFloat(form.value),
          minOrder: form.minOrder ? parseFloat(form.minOrder) : undefined,
          maxUses: form.maxUses ? parseInt(form.maxUses) : undefined,
          expiresAt: form.expiresAt || undefined,
        }),
      });
      setShowForm(false);
      setForm({ code: "", type: "percentage", value: "", minOrder: "", maxUses: "", expiresAt: "" });
      fetch();
    } catch (err: any) { setMessage(err.message); }
  }

  async function remove(id: string) {
    if (!confirm("Delete coupon?")) return;
    await apiFetch(`/admin/coupons/${id}`, { method: "DELETE" });
    fetch();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Coupons</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">{showForm ? "Cancel" : "New Coupon"}</button>
      </div>
      {message && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-red-50 text-error">{message}</div>}
      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
              <option value="percentage">Percentage</option>
              <option value="fixed_amount">Fixed Amount</option>
            </select>
            <input type="number" step="0.01" placeholder="Value" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
            <input type="number" step="0.01" placeholder="Min Order" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
            <input type="number" placeholder="Max Uses" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
            <input type="date" placeholder="Expires" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
          </div>
          <button onClick={create} className="px-4 py-2 bg-primary text-white text-sm rounded-lg">Create</button>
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
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={6} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3 font-mono font-medium">{c.code}</td>
                <td className="px-5 py-3">{c.type === "percentage" ? "Percentage" : "Fixed"}</td>
                <td className="px-5 py-3">{c.type === "percentage" ? `${c.value}%` : `£${parseFloat(c.value).toFixed(2)}`}</td>
                <td className="px-5 py-3">{c.currentUses}/{c.maxUses || "∞"}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${c.isActive ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>{c.isActive ? "Active" : "Inactive"}</span></td>
                <td className="px-5 py-3 text-right">
                  <button onClick={() => remove(c.id)} className="text-error text-xs hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
