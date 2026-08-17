"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface Category {
  id: string; name: string; slug: string; parentId: string | null; orderIndex: number; productCount?: number;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", slug: "", parentId: "", orderIndex: 0 });
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const loadData = () => {
    apiFetch<Category[]>("/admin/categories").then(setCategories)
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  function handleNameChange(name: string) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setForm({ ...form, name, slug: editingId ? form.slug : slug });
  }

  async function save() {
    if (!form.name.trim()) {
      setMessage({ text: "Name is required", type: "error" });
      return;
    }
    if (!form.slug.trim()) {
      setMessage({ text: "Slug is required", type: "error" });
      return;
    }
    try {
      if (editingId) {
        await apiFetch(`/admin/categories/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify({ name: form.name, slug: form.slug, parentId: form.parentId || null, orderIndex: form.orderIndex }),
        });
        setMessage({ text: "Category updated", type: "success" });
      } else {
        await apiFetch("/admin/categories", {
          method: "POST",
          body: JSON.stringify({ ...form, parentId: form.parentId || null }),
        });
        setMessage({ text: "Category created", type: "success" });
      }
      resetForm();
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
  }

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ name: "", slug: "", parentId: "", orderIndex: 0 });
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setForm({ name: cat.name, slug: cat.slug, parentId: cat.parentId || "", orderIndex: cat.orderIndex });
    setShowForm(true);
  }

  function confirmDelete(id: string, name: string) {
    setConfirmDialog({
      open: true,
      title: "Delete Category",
      message: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/categories/${id}`, { method: "DELETE" });
          setMessage({ text: "Category deleted", type: "success" });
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
        <h2 className="text-2xl font-bold">Categories</h2>
        <button onClick={() => showForm ? resetForm() : setShowForm(true)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">
          {showForm ? "Cancel" : "New Category"}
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
          <h3 className="text-base font-semibold">{editingId ? "Edit Category" : "New Category"}</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cat-name" className="text-xs text-text-muted block mb-1">Name *</label>
              <input id="cat-name" placeholder="Category name" value={form.name} onChange={(e) => handleNameChange(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="cat-slug" className="text-xs text-text-muted block mb-1">Slug *</label>
              <input id="cat-slug" placeholder="category-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="cat-parent" className="text-xs text-text-muted block mb-1">Parent Category</label>
              <select id="cat-parent" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
                <option value="">None (top-level)</option>
                {categories.filter((c) => c.id !== editingId).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cat-order" className="text-xs text-text-muted block mb-1">Order</label>
              <input id="cat-order" type="number" value={form.orderIndex} onChange={(e) => setForm({ ...form, orderIndex: parseInt(e.target.value) || 0 })} className="w-full px-3 py-2 border rounded-lg text-sm" />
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
              <th className="text-left px-5 py-3">Name</th>
              <th className="text-left px-5 py-3">Slug</th>
              <th className="text-left px-5 py-3">Parent</th>
              <th className="text-center px-5 py-3">Products</th>
              <th className="text-right px-5 py-3">Order</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             categories.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">No categories yet</td></tr> :
             categories.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3 font-medium">{c.name}</td>
                <td className="px-5 py-3 text-text-muted text-xs font-mono">{c.slug}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{c.parentId ? categories.find((p) => p.id === c.parentId)?.name || "—" : "—"}</td>
                <td className="px-5 py-3 text-center text-xs font-semibold"><span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">{c.productCount ?? 0}</span></td>
                <td className="px-5 py-3 text-right">{c.orderIndex}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button onClick={() => startEdit(c)} className="text-primary text-xs hover:underline font-medium">Edit</button>
                  <button onClick={() => confirmDelete(c.id, c.name)} className="text-error text-xs hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
