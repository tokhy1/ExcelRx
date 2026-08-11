"use client";

import { useEffect, useState, useParams } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

export default function ProductEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ name: "", slug: "", description: "", isPrescriptionOnly: false, status: "" });
  const [variantForm, setVariantForm] = useState({ sku: "", strength: "", packSize: "", price: "" });
  const [showVariant, setShowVariant] = useState(false);

  const fetchProduct = () => {
    apiFetch<any>(`/admin/products?limit=100`)
      .then((data) => {
        const found = data.items.find((p: any) => p.id === params.id);
        if (found) {
          setProduct(found);
          setForm({
            name: found.name,
            slug: found.slug,
            description: found.description || "",
            isPrescriptionOnly: found.isPrescriptionOnly,
            status: found.status,
          });
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchProduct(); }, [params.id]);

  async function save() {
    setMessage("");
    try {
      const updated = await apiFetch(`/admin/products/${params.id}`, { method: "PATCH", body: JSON.stringify(form) });
      setProduct(updated);
      setMessage("Saved");
    } catch (err: any) { setMessage(err.message || "Failed"); }
  }

  async function createVariant() {
    setMessage("");
    try {
      await apiFetch(`/admin/products/${params.id}/variants`, {
        method: "POST",
        body: JSON.stringify({ ...variantForm, price: parseFloat(variantForm.price) }),
      });
      setShowVariant(false);
      setVariantForm({ sku: "", strength: "", packSize: "", price: "" });
      fetchProduct();
    } catch (err: any) { setMessage(err.message || "Failed"); }
  }

  async function deleteVariant(id: string) {
    if (!confirm("Delete this variant?")) return;
    await apiFetch(`/admin/variants/${id}`, { method: "DELETE" });
    fetchProduct();
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!product) return <div className="text-center py-12 text-text-muted">Product not found</div>;

  return (
    <div>
      <button onClick={() => router.back()} className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back</button>
      <h2 className="text-2xl font-bold mb-6">Edit Product</h2>

      {message && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.includes("Failed") ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-card p-5 space-y-3">
          <div>
            <label className="text-xs text-text-muted uppercase font-semibold">Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm" />
          </div>
          <div>
            <label className="text-xs text-text-muted uppercase font-semibold">Slug</label>
            <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm font-mono" />
          </div>
          <div>
            <label className="text-xs text-text-muted uppercase font-semibold">Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPrescriptionOnly} onChange={(e) => setForm({ ...form, isPrescriptionOnly: e.target.checked })} /> Prescription Only (POM)</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 border border-gray-200 rounded-lg text-sm">
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
          <button onClick={save} className="px-6 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Save Changes</button>
        </div>

        <div className="bg-white rounded-xl shadow-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Variants</h3>
            <button onClick={() => setShowVariant(!showVariant)} className="px-3 py-1.5 text-sm border border-primary text-primary rounded-lg hover:bg-primary/5">
              {showVariant ? "Cancel" : "Add Variant"}
            </button>
          </div>

          {showVariant && (
            <div className="mb-4 p-3 border border-gray-100 rounded-lg space-y-2">
              <input placeholder="SKU" value={variantForm.sku} onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Strength (e.g. 50mg)" value={variantForm.strength} onChange={(e) => setVariantForm({ ...variantForm, strength: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <input placeholder="Pack Size (e.g. 28)" value={variantForm.packSize} onChange={(e) => setVariantForm({ ...variantForm, packSize: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              </div>
              <input type="number" step="0.01" min="0.01" placeholder="Price (£)" value={variantForm.price} onChange={(e) => setVariantForm({ ...variantForm, price: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              <button onClick={createVariant} className="px-4 py-1.5 bg-primary text-white text-xs rounded-lg hover:bg-primary-light">Create</button>
            </div>
          )}

          <div className="space-y-2 text-sm">
            {product.variants?.map((v: any) => (
              <div key={v.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                <div>
                  <span className="font-mono text-xs font-medium">{v.sku}</span>
                  {v.strength && <span className="ml-2 text-text-muted">{v.strength}</span>}
                  {v.packSize && <span className="ml-1 text-text-muted">×{v.packSize}</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-primary">£{parseFloat(v.price).toFixed(2)}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${v.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100"}`}>{v.status}</span>
                  <button onClick={() => deleteVariant(v.id)} className="text-error text-xs hover:underline">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
