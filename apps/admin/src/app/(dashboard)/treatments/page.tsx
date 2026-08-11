"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Treatment { id: string; name: string; slug: string; description: string | null; status: string; }

export default function TreatmentsPage() {
  const [items, setItems] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", description: "", status: "active" });

  const fetch = () => {
    apiFetch<Treatment[]>("/admin/treatments").then(setItems).catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, []);

  async function create() {
    try {
      await apiFetch("/admin/treatments", { method: "POST", body: JSON.stringify(form) });
      setShowForm(false);
      setForm({ name: "", slug: "", description: "", status: "active" });
      fetch();
    } catch (err: any) { alert(err.message); }
  }

  async function remove(id: string) {
    if (!confirm("Archive?")) return;
    await apiFetch(`/admin/treatments/${id}`, { method: "DELETE" });
    fetch();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Treatments</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">{showForm ? "Cancel" : "New"}</button>
      </div>
      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <input placeholder="Slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" rows={2} />
          <button onClick={create} className="px-4 py-2 bg-primary text-white text-sm rounded-lg">Create</button>
        </div>
      )}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr><th className="text-left px-5 py-3">Name</th><th className="text-left px-5 py-3">Slug</th><th className="text-left px-5 py-3">Status</th><th className="text-right px-5 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={4} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.map((t) => (
              <tr key={t.id}>
                <td className="px-5 py-3 font-medium">{t.name}</td>
                <td className="px-5 py-3 text-text-muted text-xs font-mono">{t.slug}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${t.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100"}`}>{t.status}</span></td>
                <td className="px-5 py-3 text-right"><button onClick={() => remove(t.id)} className="text-error text-xs hover:underline">Archive</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
