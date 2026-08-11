"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Category {
  id: string; name: string; slug: string; parentId: string | null; orderIndex: number;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", parentId: "", orderIndex: 0 });
  const [message, setMessage] = useState("");

  const fetchCat = () => {
    apiFetch<Category[]>("/admin/categories").then(setCategories).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchCat(); }, []);

  async function create() {
    setMessage("");
    try {
      await apiFetch("/admin/categories", {
        method: "POST",
        body: JSON.stringify({ ...form, parentId: form.parentId || null }),
      });
      setShowForm(false);
      setForm({ name: "", slug: "", parentId: "", orderIndex: 0 });
      fetchCat();
    } catch (err: any) { setMessage(err.message || "Failed"); }
  }

  async function remove(id: string) {
    if (!confirm("Delete this category?")) return;
    await apiFetch(`/admin/categories/${id}`, { method: "DELETE" });
    fetchCat();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Categories</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">
          {showForm ? "Cancel" : "New Category"}
        </button>
      </div>
      {message && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-green-50 text-success">{message}</div>}
      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <input placeholder="Slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <input type="number" placeholder="Order" value={form.orderIndex} onChange={(e) => setForm({ ...form, orderIndex: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <button onClick={create} className="px-4 py-2 bg-primary text-white text-sm rounded-lg">Create</button>
        </div>
      )}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Name</th>
              <th className="text-left px-5 py-3">Slug</th>
              <th className="text-right px-5 py-3">Order</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={4} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             categories.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3 font-medium">{c.name}</td>
                <td className="px-5 py-3 text-text-muted text-xs font-mono">{c.slug}</td>
                <td className="px-5 py-3 text-right">{c.orderIndex}</td>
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
