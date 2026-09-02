"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Layers,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FolderTree,
} from "lucide-react";

interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  orderIndex: number;
  productCount?: number;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", slug: "", parentId: "", orderIndex: 0 });
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    variant: "danger" | "warning" | "primary";
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: "",
    message: "",
    variant: "primary",
    confirmLabel: "Confirm",
    onConfirm: () => {},
  });

  const loadData = () => {
    setLoading(true);
    apiFetch<Category[]>("/admin/categories")
      .then(setCategories)
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  function handleNameChange(name: string) {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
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
          body: JSON.stringify({
            name: form.name,
            slug: form.slug,
            parentId: form.parentId || null,
            orderIndex: form.orderIndex,
          }),
        });
        setMessage({ text: "Category updated successfully", type: "success" });
      } else {
        await apiFetch("/admin/categories", {
          method: "POST",
          body: JSON.stringify({ ...form, parentId: form.parentId || null }),
        });
        setMessage({ text: "Category created successfully", type: "success" });
      }
      resetForm();
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save category", type: "error" });
    }
  }

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ name: "", slug: "", parentId: "", orderIndex: 0 });
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setForm({
      name: cat.name,
      slug: cat.slug,
      parentId: cat.parentId || "",
      orderIndex: cat.orderIndex,
    });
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
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to delete", type: "error" });
        }
      },
    });
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">Categories</h2>
          <p className="text-xs text-ink-muted mt-0.5">Organize pharmacy catalog and medical taxonomies</p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? resetForm() : setShowForm(true))}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
        >
          {showForm ? "Cancel" : <><Plus className="size-4" /> Add Category</>}
        </button>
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

      {/* Form Drawer / Container */}
      {showForm && (
        <div className="rounded-3xl border border-accent-brand/30 bg-surface-brand p-6 sm:p-8 shadow-md space-y-4 animate-slide-up">
          <div className="flex items-center gap-2 pb-3 border-b border-accent-brand/20">
            <FolderTree className="size-5 text-accent-brand" />
            <h3 className="text-base font-extrabold text-ink-primary">
              {editingId ? "Edit Category" : "New Category Taxonomy"}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Category Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Hair Loss Treatments"
                value={form.name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                URL Slug *
              </label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-mono text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Parent Category (Optional)
              </label>
              <select
                value={form.parentId}
                onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
              >
                <option value="">None (Top-Level Category)</option>
                {categories
                  .filter((c) => c.id !== editingId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Display Order Index
              </label>
              <input
                type="number"
                value={form.orderIndex}
                onChange={(e) => setForm({ ...form, orderIndex: parseInt(e.target.value) || 0 })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
            >
              {editingId ? "Update Category" : "Create Category"}
            </button>
          </div>
        </div>
      )}

      {/* Categories Table */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Name</th>
                <th className="py-3.5 px-3">Slug</th>
                <th className="py-3.5 px-3">Parent</th>
                <th className="py-3.5 px-3 text-center">Products</th>
                <th className="py-3.5 px-3 text-right">Order</th>
                <th className="py-3.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-xs text-ink-muted">
                    No categories found. Click &quot;Add Category&quot; to define your catalog structure.
                  </td>
                </tr>
              ) : (
                categories.map((c) => (
                  <tr key={c.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-xs text-ink-primary flex items-center gap-2">
                        <Layers className="size-4 text-accent-brand shrink-0" />
                        <span>{c.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-mono text-ink-muted">{c.slug}</td>
                    <td className="py-3.5 px-3 text-xs text-ink-secondary">
                      {c.parentId ? (
                        <span className="font-semibold">
                          {categories.find((p) => p.id === c.parentId)?.name || "—"}
                        </span>
                      ) : (
                        <span className="text-ink-muted">Top-Level</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-accent-brand/10 text-accent-brand">
                        {c.productCount ?? 0}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs font-mono text-ink-muted">
                      {c.orderIndex}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                          title="Edit Category"
                        >
                          <Edit className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmDelete(c.id, c.name)}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          title="Delete Category"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </AuthGuard>
  );
}
