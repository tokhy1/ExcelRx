"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatCurrency } from "@excelrx/utils/client";
import { ImageUploader } from "@/components/media/image-uploader";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  ArrowLeft,
  Pill,
  Plus,
  Trash2,
  Edit,
  Save,
  CheckCircle2,
  AlertCircle,
  Package,
  Layers,
  Image as ImageIcon,
  Star,
} from "lucide-react";

export default function ProductEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    classification: "POM",
    isPrescriptionOnly: false,
    status: "",
    categoryId: "",
  });
  const [variantForm, setVariantForm] = useState({
    id: "",
    sku: "",
    strength: "",
    packSize: "",
    price: "",
  });
  const [showVariant, setShowVariant] = useState(false);
  const [newImageAlt, setNewImageAlt] = useState("");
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

  const fetchData = () => {
    Promise.all([
      apiFetch<any>(`/admin/products/${params.id}`),
      apiFetch<any>("/admin/categories"),
    ])
      .then(([prodData, catData]) => {
        setProduct(prodData);
        setForm({
          name: prodData.name,
          slug: prodData.slug,
          description: prodData.description || "",
          classification: prodData.classification || (prodData.isPrescriptionOnly ? "POM" : "P"),
          isPrescriptionOnly: prodData.isPrescriptionOnly,
          status: prodData.status,
          categoryId: prodData.categoryId || "",
        });
        setCategories(catData.items || catData || []);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, [params.id]);

  async function save() {
    setMessage({ text: "", type: "success" });
    try {
      const isPrescriptionOnly = form.classification === "POM";
      const updated = await apiFetch<any>(`/admin/products/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...form,
          isPrescriptionOnly,
          categoryId: form.categoryId || null,
        }),
      });
      setProduct((prev: any) => (prev && updated ? { ...prev, ...updated } : prev));
      setMessage({ text: "Product details saved successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save product", type: "error" });
    }
  }

  async function saveVariant() {
    setMessage({ text: "", type: "success" });
    try {
      const priceVal = parseFloat(variantForm.price);
      const payload = { ...variantForm, price: isNaN(priceVal) ? 0 : priceVal };
      if (variantForm.id) {
        await apiFetch(`/admin/variants/${variantForm.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(`/admin/products/${params.id}/variants`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setShowVariant(false);
      setVariantForm({ id: "", sku: "", strength: "", packSize: "", price: "" });
      setMessage({ text: "Variant saved successfully", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save variant", type: "error" });
    }
  }

  function editVariant(v: any) {
    setVariantForm({
      id: v.id,
      sku: v.sku,
      strength: v.strength || "",
      packSize: v.packSize || "",
      price: v.price || "",
    });
    setShowVariant(true);
  }

  function deleteVariant(id: string) {
    setConfirmDialog({
      open: true,
      title: "Delete Variant",
      message: "Are you sure you want to delete this variant SKU? This action cannot be undone.",
      variant: "danger",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/variants/${id}`, { method: "DELETE" });
          setMessage({ text: "Variant deleted", type: "success" });
          fetchData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to delete variant", type: "error" });
        }
      },
    });
  }

  function deleteProductImage(imageId: string) {
    setConfirmDialog({
      open: true,
      title: "Delete Product Image",
      message: "Are you sure you want to remove this image from the product gallery?",
      variant: "danger",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/upload/product/image/${imageId}`, { method: "DELETE" });
          setMessage({ text: "Product image deleted", type: "success" });
          fetchData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to delete image", type: "error" });
        }
      },
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-80">
        <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center max-w-md mx-auto">
        <p className="text-sm font-semibold text-ink-muted">Product not found</p>
        <Link
          href="/products"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand"
        >
          <ArrowLeft className="size-3.5" /> Back to products
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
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
      <div>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary mb-2 transition-colors"
        >
          <ArrowLeft className="size-3.5" /> Back to Products
        </button>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-primary-brand text-accent-brand shadow-sm">
              <Pill className="size-5" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
                {product.name}
              </h2>
              <p className="text-xs text-ink-muted font-mono">{product.slug}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={save}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
          >
            <Save className="size-4" />
            Save Changes
          </button>
        </div>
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

      {/* Product Details Form */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-5">
        <h3 className="text-base font-extrabold text-ink-primary">General Information</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Product Title *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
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
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Category
            </label>
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            >
              <option value="">None (Uncategorized)</option>
              {categories.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Publication Status
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            >
              <option value="draft">Draft (Hidden from catalog)</option>
              <option value="active">Active (Published)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Classification *
            </label>
            <select
              value={form.classification}
              onChange={(e) => setForm({ ...form, classification: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            >
              <option value="POM">POM — Prescription Only Medicine</option>
              <option value="P">P — Pharmacy Medicine (OTC)</option>
              <option value="GSL">GSL — General Sale List</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Prescription Requirement
            </label>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-secondary">
              {form.classification === "POM"
                ? "Requires online consultation and doctor approval before dispensing."
                : "Over-the-counter medicine. Can be purchased directly."}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
            Clinical Description
          </label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
          />
        </div>
      </div>

      {/* Product Media Gallery Card */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <ImageIcon className="size-5 text-accent-brand" />
              <h3 className="text-base font-extrabold text-ink-primary">Media Gallery</h3>
            </div>
            <p className="text-xs text-ink-muted mt-0.5">
              High-resolution product photography for storefront catalog and product display
            </p>
          </div>
          <span className="text-xs font-bold text-ink-muted">
            {product.images?.length || 0} image(s) uploaded
          </span>
        </div>

        {/* Existing Images Grid */}
        {product.images && product.images.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {product.images.map((img: any, idx: number) => (
              <div
                key={img.id}
                className="group relative rounded-2xl border border-slate-200 bg-slate-900/5 overflow-hidden aspect-square flex flex-col justify-between"
              >
                <img
                  src={img.url.startsWith("http") ? img.url : `/api/media/${img.url}`}
                  alt={img.altText || product.name}
                  className="w-full h-full object-cover object-center"
                />

                {/* Primary Badge */}
                {idx === 0 && (
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-accent-brand text-ink-primary text-[10px] font-extrabold shadow-sm flex items-center gap-1">
                    <Star className="size-3 fill-ink-primary" />
                    <span>Primary</span>
                  </div>
                )}

                {/* Delete button overlay */}
                <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center p-2">
                  <button
                    type="button"
                    onClick={() => deleteProductImage(img.id)}
                    className="p-2 rounded-xl bg-rose-600 text-white hover:bg-rose-700 shadow-md transition-all flex items-center gap-1 text-xs font-bold"
                    title="Delete image"
                  >
                    <Trash2 className="size-4" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-muted italic py-2">
            No product photos uploaded yet. Upload images below to showcase this medicine on the website.
          </p>
        )}

        {/* Image Uploader */}
        <div className="pt-2 border-t border-slate-100">
          <label className="block text-xs font-bold text-ink-muted uppercase mb-2">
            Upload New Product Image
          </label>
          <ImageUploader
            uploadEndpoint={`/admin/upload/product/${params.id}/image`}
            extraFormData={{
              orderIndex: String(product.images?.length || 0),
            }}
            showAltInput={true}
            altText={newImageAlt}
            onAltTextChange={setNewImageAlt}
            onUploadComplete={() => {
              setNewImageAlt("");
              setMessage({ text: "Product image uploaded successfully", type: "success" });
              fetchData();
            }}
            helperText="JPEG, PNG, WebP or AVIF up to 5MB (Square or 4:3 recommended)"
          />
        </div>
      </div>

      {/* Pricing Variants Section */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-ink-primary">Pricing & Packaging Variants</h3>
            <p className="text-xs text-ink-muted mt-0.5">Strengths, pack sizes, SKUs, and retail prices</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setVariantForm({ id: "", sku: "", strength: "", packSize: "", price: "" });
              setShowVariant(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-accent-brand/10 text-accent-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
          >
            <Plus className="size-3.5" /> Add Variant
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase">
                <th className="py-3 px-3">SKU</th>
                <th className="py-3 px-3">Strength</th>
                <th className="py-3 px-3">Pack Size</th>
                <th className="py-3 px-3">Price</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {product.variants?.map((v: any) => (
                <tr key={v.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-3 font-mono text-xs font-bold text-ink-primary">{v.sku}</td>
                  <td className="py-3 px-3 text-xs text-ink-secondary">{v.strength || "—"}</td>
                  <td className="py-3 px-3 text-xs text-ink-secondary">{v.packSize || "—"}</td>
                  <td className="py-3 px-3 text-xs font-extrabold text-ink-primary">
                    {formatCurrency(v.price)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => editVariant(v)}
                        className="p-1 text-ink-muted hover:text-ink-primary"
                        title="Edit"
                      >
                        <Edit className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteVariant(v.id)}
                        className="p-1 text-rose-500 hover:text-rose-700"
                        title="Delete"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {(!product.variants || product.variants.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-ink-muted">
                    No variants configured. Click &quot;Add Variant&quot; to define SKUs.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Variant Modal */}
      {showVariant && (
        <div className="fixed inset-0 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-ink-primary">
                {variantForm.id ? "Edit SKU Variant" : "Add SKU Variant"}
              </h3>
              <button
                type="button"
                onClick={() => setShowVariant(false)}
                className="text-ink-muted hover:text-ink-primary text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  SKU Code *
                </label>
                <input
                  type="text"
                  placeholder="e.g. FIN-001-28"
                  value={variantForm.sku}
                  onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Strength / Dosage
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1mg, 50mg, 5%"
                  value={variantForm.strength}
                  onChange={(e) => setVariantForm({ ...variantForm, strength: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Pack Size
                </label>
                <input
                  type="text"
                  placeholder="e.g. 28 tablets, 60ml solution"
                  value={variantForm.packSize}
                  onChange={(e) => setVariantForm({ ...variantForm, packSize: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Retail Price (£) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 19.99"
                  value={variantForm.price}
                  onChange={(e) => setVariantForm({ ...variantForm, price: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowVariant(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveVariant}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                Save Variant
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
