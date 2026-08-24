"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface Treatment {
  id: string; name: string; slug: string; description: string | null; status: string;
  questionnaireId?: string | null; questionnaireName?: string | null;
  productIds?: string[]; productNames?: string[];
}

interface Questionnaire { id: string; title: string; }
interface Product { id: string; name: string; }

export default function TreatmentsPage() {
  const [items, setItems] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", slug: "", description: "", status: "active", questionnaireId: "", productIds: [] as string[] });
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const loadData = () => {
    apiFetch<Treatment[]>("/admin/treatments").then(setItems)
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  };

  const loadDropdowns = () => {
    apiFetch<Questionnaire[]>("/admin/questionnaires")
      .then(setQuestionnaires)
      .catch(() => {});
    apiFetch<{ items: Product[] }>("/admin/products?limit=100")
      .then((d) => setProducts(d.items || []))
      .catch(() => {});
  };

  useEffect(() => { loadData(); loadDropdowns(); }, []);

  function handleNameChange(name: string) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setForm({ ...form, name, slug: editingId ? form.slug : slug });
  }

  async function save() {
    if (!form.name.trim() || !form.slug.trim()) {
      setMessage({ text: "Name and slug are required", type: "error" });
      return;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) {
      setMessage({ text: "Slug must be lowercase alphanumeric with hyphens (e.g., treatment-name)", type: "error" });
      return;
    }
    try {
      if (editingId) {
        await apiFetch(`/admin/treatments/${editingId}`, { method: "PATCH", body: JSON.stringify(form) });
        setMessage({ text: "Treatment updated", type: "success" });
      } else {
        await apiFetch("/admin/treatments", { method: "POST", body: JSON.stringify(form) });
        setMessage({ text: "Treatment created", type: "success" });
      }
      resetForm();
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
  }

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ name: "", slug: "", description: "", status: "active", questionnaireId: "", productIds: [] });
  }

  function startEdit(t: Treatment) {
    setEditingId(t.id);
    setForm({ name: t.name, slug: t.slug, description: t.description || "", status: t.status, questionnaireId: t.questionnaireId || "", productIds: t.productIds || [] });
    setShowForm(true);
  }

  function toggleProductId(pid: string) {
    const ids = form.productIds.includes(pid)
      ? form.productIds.filter((id) => id !== pid)
      : [...form.productIds, pid];
    setForm({ ...form, productIds: ids });
  }

  function confirmArchive(id: string, name: string) {
    setConfirmDialog({
      open: true,
      title: "Archive Treatment",
      message: `Are you sure you want to archive "${name}"? It will no longer be available for new consultations.`,
      variant: "warning",
      confirmLabel: "Archive",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/treatments/${id}`, { method: "DELETE" });
          setMessage({ text: "Treatment archived", type: "success" });
          loadData();
        } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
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
        <h2 className="text-2xl font-bold">Treatments</h2>
        <button onClick={() => showForm ? resetForm() : setShowForm(true)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">
          {showForm ? "Cancel" : "New Treatment"}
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
          <h3 className="text-base font-semibold">{editingId ? "Edit Treatment" : "New Treatment"}</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-name" className="text-xs text-text-muted block mb-1">Name *</label>
              <input id="tx-name" placeholder="Treatment name" value={form.name} onChange={(e) => handleNameChange(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="tx-slug" className="text-xs text-text-muted block mb-1">Slug *</label>
              <input id="tx-slug" placeholder="treatment-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
          </div>
          <div>
            <label htmlFor="tx-desc" className="text-xs text-text-muted block mb-1">Description</label>
            <textarea id="tx-desc" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm resize-none" rows={2} />
          </div>
          {editingId && (
            <div>
              <label htmlFor="tx-status" className="text-xs text-text-muted block mb-1">Status</label>
              <select id="tx-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          )}
          <div>
            <label htmlFor="tx-questionnaire" className="text-xs text-text-muted block mb-1">Questionnaire</label>
            <select id="tx-questionnaire" value={form.questionnaireId} onChange={(e) => setForm({ ...form, questionnaireId: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
              <option value="">No questionnaire</option>
                  {questionnaires.map((q) => (
                <option key={q.id} value={q.id}>{q.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-text-muted block mb-1">Product Associations</label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowProductDropdown(!showProductDropdown)}
                className="w-full px-3 py-2 border rounded-lg text-sm text-left flex items-center justify-between"
              >
                <span className="truncate">{form.productIds.length > 0 ? `${form.productIds.length} product${form.productIds.length > 1 ? "s" : ""} selected` : "No products selected"}</span>
                <span className="ml-2 text-gray-400">{showProductDropdown ? "▲" : "▼"}</span>
              </button>
              {showProductDropdown && (
                <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {products.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-text-muted">No products available</div>
                  ) : (
                    products.map((p) => (
                      <label key={p.id} className="flex items-center px-3 py-2 text-sm hover:bg-gray-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.productIds.includes(p.id)}
                          onChange={() => toggleProductId(p.id)}
                          className="mr-2 rounded"
                        />
                        {p.name}
                      </label>
                    ))
                  )}
                </div>
              )}
            </div>
            {form.productIds.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {form.productIds.map((pid) => {
                  const prod = products.find((p) => p.id === pid);
                  return (
                    <span key={pid} className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded-full text-xs">
                      {prod?.name || pid}
                      <button onClick={() => toggleProductId(pid)} className="hover:text-primary-dark">×</button>
                    </span>
                  );
                })}
              </div>
            )}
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
            <tr><th className="text-left px-5 py-3">Name</th><th className="text-left px-5 py-3">Slug</th><th className="text-left px-5 py-3">Questionnaire</th><th className="text-left px-5 py-3">Products</th><th className="text-left px-5 py-3">Status</th><th className="text-right px-5 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">No treatments yet</td></tr> :
             items.map((t) => (
              <tr key={t.id}>
                <td className="px-5 py-3 font-medium">{t.name}</td>
                <td className="px-5 py-3 text-text-muted text-xs font-mono">{t.slug}</td>
                <td className="px-5 py-3 text-xs">{t.questionnaireName || <span className="text-text-muted">—</span>}</td>
                <td className="px-5 py-3">
                  <div className="flex flex-wrap gap-1">
                    {t.productNames && t.productNames.length > 0 ? t.productNames.map((pn, i) => (
                      <span key={i} className="px-1.5 py-0.5 bg-primary/10 text-primary rounded-full text-xs">{pn}</span>
                    )) : <span className="text-text-muted text-xs">—</span>}
                  </div>
                </td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${t.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>{t.status}</span></td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button onClick={() => startEdit(t)} className="text-primary text-xs hover:underline font-medium">Edit</button>
                  {t.status === "active" && <button onClick={() => confirmArchive(t.id, t.name)} className="text-warning text-xs hover:underline">Archive</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
