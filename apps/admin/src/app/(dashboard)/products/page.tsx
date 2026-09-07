"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";
import { formatCurrency } from "@excelrx/utils/client";
import {
  Pill,
  Search,
  Plus,
  Trash2,
  Edit,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Layers,
  Sparkles,
} from "lucide-react";

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isPrescriptionOnly: boolean;
  status: string;
  categoryId: string | null;
  createdAt: string;
  variants: Array<{
    id: string;
    sku: string;
    strength: string | null;
    packSize: string | null;
    price: string;
    status: string;
  }>;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    classification: "POM",
    status: "active",
    // First variant fields
    createFirstVariant: true,
    strength: "",
    packSize: "",
    price: "",
    initialStock: "100",
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const limit = 20;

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

  const debouncedSearch = useDebounce(search, 500);

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());

    apiFetch<{ items: ProductItem[]; total: number }>(`/admin/products?${params}`)
      .then((data) => {
        setProducts(data.items);
        setTotal(data.total);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load products", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [page, debouncedSearch]);

  function handleNameChange(name: string) {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setForm((prev) => ({ ...prev, name, slug }));
  }

  async function createProduct() {
    if (!form.name.trim()) {
      setMessage({ text: "Product Name is required", type: "error" });
      return;
    }
    if (!form.slug.trim()) {
      setMessage({ text: "Product Slug is required", type: "error" });
      return;
    }

    if (form.createFirstVariant && form.price) {
      const priceNum = parseFloat(form.price);
      if (isNaN(priceNum) || priceNum <= 0) {
        setMessage({ text: "Variant price must be a valid positive number", type: "error" });
        return;
      }
    }

    setSubmitting(true);
    try {
      const isPrescriptionOnly = form.classification === "POM";
      const productPayload = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim() || undefined,
        classification: form.classification,
        isPrescriptionOnly,
        status: form.status,
      };

      const createdProduct = await apiFetch<{ id: string; name: string }>("/admin/products", {
        method: "POST",
        body: JSON.stringify(productPayload),
      });

      // Create first variant if requested and price is provided
      if (form.createFirstVariant && form.price && createdProduct?.id) {
        const variantPayload = {
          strength: form.strength.trim() || undefined,
          packSize: form.packSize.trim() || undefined,
          price: parseFloat(form.price),
          status: "active",
        };

        const createdVariant = await apiFetch<{ id: string }>(
          `/admin/products/${createdProduct.id}/variants`,
          {
            method: "POST",
            body: JSON.stringify(variantPayload),
          }
        );

        // Adjust initial stock if specified and > 0
        const stockNum = parseInt(form.initialStock);
        if (!isNaN(stockNum) && stockNum > 0 && createdVariant?.id) {
          await apiFetch(`/admin/inventory/${createdVariant.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              quantity: stockNum,
              reason: "Initial stock on product creation",
            }),
          });
        }
      }

      setShowCreate(false);
      setForm({
        name: "",
        slug: "",
        description: "",
        classification: "POM",
        status: "active",
        createFirstVariant: true,
        strength: "",
        packSize: "",
        price: "",
        initialStock: "100",
      });
      setMessage({ text: "Product created successfully", type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to create product", type: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  function confirmDelete(id: string, name: string) {
    setConfirmDialog({
      open: true,
      title: "Delete Product",
      message: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/products/${id}`, { method: "DELETE" });
          setMessage({ text: "Product deleted", type: "success" });
          loadData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to delete", type: "error" });
        }
      },
    });
  }

  async function toggleStatus(product: ProductItem) {
    const newStatus = product.status === "active" ? "draft" : "active";
    try {
      await apiFetch(`/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update status", type: "error" });
    }
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin", "Pharmacist"]}>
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

      {/* Header & Create Product Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">Products</h2>
          <p className="text-xs text-ink-muted mt-0.5">Manage medicines, pricing variants, and stock</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
        >
          <Plus className="size-4" />
          Add Product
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

      {/* Main Container */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
        {/* Search filter */}
        <div className="relative max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
          <input
            type="search"
            placeholder="Search products by title or slug..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
          />
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Product Name</th>
                <th className="py-3.5 px-3">Classification</th>
                <th className="py-3.5 px-3">Variants & Price</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-xs text-ink-muted">
                    No products found. Click &quot;Add Product&quot; to create one.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const prices = p.variants?.map((v) => parseFloat(v.price)).filter((n) => !isNaN(n)) || [];
                  const minPrice = prices.length ? Math.min(...prices) : null;
                  const maxPrice = prices.length ? Math.max(...prices) : null;
                  const priceStr =
                    minPrice !== null
                      ? minPrice === maxPrice
                        ? formatCurrency(minPrice)
                        : `${formatCurrency(minPrice)} - ${formatCurrency(maxPrice!)}`
                      : "No price set";

                  return (
                    <tr key={p.id} className="group hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3">
                        <Link
                          href={`/products/${p.id}`}
                          className="font-bold text-ink-primary hover:text-accent-brand transition-colors text-xs flex items-center gap-2"
                        >
                          <Pill className="size-4 text-accent-brand shrink-0" />
                          <span>{p.name}</span>
                        </Link>
                        <div className="text-[11px] text-ink-muted font-mono mt-0.5">{p.slug}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        {p.isPrescriptionOnly ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200/60">
                            Prescription (POM)
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200/60">
                            Pharmacy (P / OTC)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-xs font-extrabold text-ink-primary">{priceStr}</div>
                        <div className="text-[11px] text-ink-muted">
                          {p.variants?.length || 0} variant(s) configured
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() => toggleStatus(p)}
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer capitalize ${
                            p.status === "active"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                          }`}
                        >
                          {p.status}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/products/${p.id}`}
                            className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                            title="Edit Product"
                          >
                            <Edit className="size-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => confirmDelete(p.id, p.name)}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                            title="Delete Product"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > limit && (
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-ink-muted font-medium">
              Showing {products.length} of {total} products
            </span>
            <Pagination page={page} total={total} limit={limit} onPageChange={(p) => setPage(p)} />
          </div>
        )}
      </div>

      {/* Create Product Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in overflow-y-auto">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-ink-primary">Add New Product</h3>
                <p className="text-xs text-ink-muted mt-0.5">Register medicine and configure initial variant</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-ink-muted hover:text-ink-primary p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Product Basic Info */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Finasteride Tablets"
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    URL Slug *
                  </label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                      Classification *
                    </label>
                    <select
                      value={form.classification}
                      onChange={(e) => setForm((prev) => ({ ...prev, classification: e.target.value }))}
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                    >
                      <option value="POM">POM — Prescription Only</option>
                      <option value="P">P — Pharmacy Medicine (OTC)</option>
                      <option value="GSL">GSL — General Sale List</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                    >
                      <option value="active">Active</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Short clinical and marketing summary..."
                    value={form.description}
                    onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>
              </div>

              {/* Initial Variant Section */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 font-bold text-ink-primary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.createFirstVariant}
                      onChange={(e) => setForm((prev) => ({ ...prev, createFirstVariant: e.target.checked }))}
                      className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
                    />
                    <span>Add First Variant & Inventory</span>
                  </label>
                  <span className="text-[11px] text-ink-muted font-medium">Auto-creates dispensary SKU</span>
                </div>

                {form.createFirstVariant && (
                  <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                          Strength / Dose
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 1mg or 50mg"
                          value={form.strength}
                          onChange={(e) => setForm((prev) => ({ ...prev, strength: e.target.value }))}
                          className="w-full p-2 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                          Pack Size
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 28 tablets"
                          value={form.packSize}
                          onChange={(e) => setForm((prev) => ({ ...prev, packSize: e.target.value }))}
                          className="w-full p-2 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                          Price (£) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="19.99"
                          value={form.price}
                          onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                          className="w-full p-2 rounded-xl bg-surface-light border border-slate-200 text-xs font-bold text-ink-primary focus:border-accent-brand focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-ink-muted uppercase mb-1">
                          Initial Stock (units)
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="100"
                          value={form.initialStock}
                          onChange={(e) => setForm((prev) => ({ ...prev, initialStock: e.target.value }))}
                          className="w-full p-2 rounded-xl bg-surface-light border border-slate-200 text-xs font-bold text-ink-primary focus:border-accent-brand focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={createProduct}
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {submitting ? (
                  <>
                    <div className="size-3.5 rounded-full border-2 border-surface-brand border-t-transparent animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <span>Create Product</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
