"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Stethoscope,
  Plus,
  Edit,
  Archive,
  CheckCircle2,
  AlertCircle,
  FileQuestion,
  Pill,
  ChevronDown,
  Sparkles,
} from "lucide-react";

interface Treatment {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  questionnaireId?: string | null;
  questionnaireName?: string | null;
  productIds?: string[];
  productNames?: string[];
}

interface Questionnaire {
  id: string;
  title: string;
}

interface Product {
  id: string;
  name: string;
}

export default function TreatmentsPage() {
  const [items, setItems] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    status: "active",
    questionnaireId: "",
    productIds: [] as string[],
  });
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showProductDropdown, setShowProductDropdown] = useState(false);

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
    apiFetch<Treatment[]>("/admin/treatments")
      .then(setItems)
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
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

  useEffect(() => {
    loadData();
    loadDropdowns();
  }, []);

  function handleNameChange(name: string) {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setForm({ ...form, name, slug: editingId ? form.slug : slug });
  }

  async function save() {
    if (!form.name.trim() || !form.slug.trim()) {
      setMessage({ text: "Name and slug are required", type: "error" });
      return;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) {
      setMessage({
        text: "Slug must be lowercase alphanumeric with hyphens (e.g., treatment-name)",
        type: "error",
      });
      return;
    }
    try {
      if (editingId) {
        await apiFetch(`/admin/treatments/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        setMessage({ text: "Treatment updated successfully", type: "success" });
      } else {
        await apiFetch("/admin/treatments", { method: "POST", body: JSON.stringify(form) });
        setMessage({ text: "Treatment created successfully", type: "success" });
      }
      resetForm();
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed", type: "error" });
    }
  }

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({
      name: "",
      slug: "",
      description: "",
      status: "active",
      questionnaireId: "",
      productIds: [],
    });
  }

  function startEdit(t: Treatment) {
    setEditingId(t.id);
    setForm({
      name: t.name,
      slug: t.slug,
      description: t.description || "",
      status: t.status,
      questionnaireId: t.questionnaireId || "",
      productIds: t.productIds || [],
    });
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
      message: `Are you sure you want to archive "${name}"? It will no longer be available for new patient consultations.`,
      variant: "warning",
      confirmLabel: "Archive",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/treatments/${id}`, { method: "DELETE" });
          setMessage({ text: "Treatment archived successfully", type: "success" });
          loadData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to archive", type: "error" });
        }
      },
    });
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Doctor"]}>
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
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">Treatments</h2>
          <p className="text-xs text-ink-muted mt-0.5">Clinical consultation services and mapped medications</p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? resetForm() : setShowForm(true))}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
        >
          {showForm ? "Cancel" : <><Plus className="size-4" /> Add Treatment</>}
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
            <Stethoscope className="size-5 text-accent-brand" />
            <h3 className="text-base font-extrabold text-ink-primary">
              {editingId ? "Edit Treatment Configuration" : "New Treatment Service"}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Treatment Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Weight Loss Treatment"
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
                Linked Consultation Questionnaire
              </label>
              <select
                value={form.questionnaireId}
                onChange={(e) => setForm({ ...form, questionnaireId: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
              >
                <option value="">No Questionnaire Attached</option>
                {questionnaires.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title}
                  </option>
                ))}
              </select>
            </div>

            {editingId && (
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                >
                  <option value="active">Active (Available for consult)</option>
                  <option value="archived">Archived (Disabled)</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Clinical Overview & Summary
            </label>
            <textarea
              rows={3}
              placeholder="Clinical description for patients..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-3 rounded-2xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>

          {/* Product Association Multi-select */}
          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Associated Medicine Products
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowProductDropdown(!showProductDropdown)}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-left flex items-center justify-between text-ink-primary"
              >
                <span className="truncate">
                  {form.productIds.length > 0
                    ? `${form.productIds.length} medicine product(s) linked`
                    : "Select medicine products to associate..."}
                </span>
                <ChevronDown className="size-4 text-ink-muted" />
              </button>

              {showProductDropdown && (
                <div className="absolute z-20 w-full mt-1 bg-surface-light border border-slate-200 rounded-2xl shadow-xl max-h-48 overflow-y-auto p-2">
                  {products.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 p-2 rounded-xl text-xs hover:bg-slate-50 cursor-pointer text-ink-primary font-medium"
                    >
                      <input
                        type="checkbox"
                        checked={form.productIds.includes(p.id)}
                        onChange={() => toggleProductId(p.id)}
                        className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {form.productIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {form.productIds.map((pid) => {
                  const prod = products.find((p) => p.id === pid);
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-brand/10 text-accent-brand text-[11px] font-bold"
                    >
                      <Pill className="size-3" />
                      {prod?.name || pid}
                      <button
                        type="button"
                        onClick={() => toggleProductId(pid)}
                        className="hover:text-ink-primary ml-0.5"
                      >
                        ✕
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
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
              {editingId ? "Update Treatment" : "Create Treatment"}
            </button>
          </div>
        </div>
      )}

      {/* Treatments Table */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Treatment</th>
                <th className="py-3.5 px-3">Slug</th>
                <th className="py-3.5 px-3">Consultation Form</th>
                <th className="py-3.5 px-3">Linked Medicines</th>
                <th className="py-3.5 px-3">Status</th>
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
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-xs text-ink-muted">
                    No treatments found. Click &quot;Add Treatment&quot; to configure a clinical service.
                  </td>
                </tr>
              ) : (
                items.map((t) => (
                  <tr key={t.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-xs text-ink-primary flex items-center gap-2">
                        <Stethoscope className="size-4 text-accent-brand shrink-0" />
                        <span>{t.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-mono text-ink-muted">{t.slug}</td>
                    <td className="py-3.5 px-3 text-xs">
                      {t.questionnaireName ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-ink-primary">
                          <FileQuestion className="size-3.5 text-accent-brand" />
                          {t.questionnaireName}
                        </span>
                      ) : (
                        <span className="text-ink-muted">None attached</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex flex-wrap gap-1">
                        {t.productNames && t.productNames.length > 0 ? (
                          t.productNames.map((pn, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-ink-secondary"
                            >
                              {pn}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-ink-muted">—</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                          t.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(t)}
                          className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                          title="Edit Treatment"
                        >
                          <Edit className="size-4" />
                        </button>
                        {t.status === "active" && (
                          <button
                            type="button"
                            onClick={() => confirmArchive(t.id, t.name)}
                            className="p-1.5 rounded-lg text-amber-600 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                            title="Archive Treatment"
                          >
                            <Archive className="size-4" />
                          </button>
                        )}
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
