"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

export default function ProductEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [form, setForm] = useState({ name: "", slug: "", description: "", isPrescriptionOnly: false, status: "", categoryId: "", imageUrl: "" });
  const [variantForm, setVariantForm] = useState({ id: "", sku: "", strength: "", packSize: "", price: "" });
  const [showVariant, setShowVariant] = useState(false);

  const fetchData = () => {
    Promise.all([
      apiFetch<any>(`/admin/products/${params.id}`),
      apiFetch<any>('/admin/categories')
    ])
      .then(([prodData, catData]) => {
        setProduct(prodData);
        let imgUrl = "";
        if (prodData.metadata) {
          try {
            const meta = typeof prodData.metadata === "string" ? JSON.parse(prodData.metadata || "{}") : prodData.metadata;
            imgUrl = meta?.imageUrl || "";
          } catch (_e) {
            void _e;
          }
        }
        setForm({
          name: prodData.name,
          slug: prodData.slug,
          description: prodData.description || "",
          isPrescriptionOnly: prodData.isPrescriptionOnly,
          status: prodData.status,
          categoryId: prodData.categoryId || "",
          imageUrl: imgUrl,
        });
        setCategories(catData.items || catData || []);
      })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, [params.id]);

  async function save() {
    setMessage({ text: "", type: "success" });
    try {
      let metaBase: any = {};
      if (product?.metadata) {
        const parsedMeta = typeof product.metadata === "string" ? JSON.parse(product.metadata) : product.metadata;
        metaBase = Array.isArray(parsedMeta) ? (parsedMeta[0] || {}) : parsedMeta;
      }
      const metadata = { ...metaBase, imageUrl: form.imageUrl };
      const updated = await apiFetch(`/admin/products/${params.id}`, { 
        method: "PATCH", 
        body: JSON.stringify({ 
          ...form, 
          categoryId: form.categoryId || null,
          metadata
        }) 
      });
      setProduct(updated);
      setMessage({ text: "Saved", type: "success" });
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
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
      fetchData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
  }

  function editVariant(v: any) {
    setVariantForm({
      id: v.id,
      sku: v.sku,
      strength: v.strength || "",
      packSize: v.packSize || "",
      price: v.price,
    });
    setShowVariant(true);
  }

  async function deleteVariant(id: string) {
    if (!confirm("Delete this variant?")) return;
    await apiFetch(`/admin/variants/${id}`, { method: "DELETE" });
    fetchData();
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!product) return <div className="text-center py-12 text-text-muted">Product not found</div>;

  return (
    <div>
      <button onClick={() => router.back()} className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back</button>
      <h2 className="text-2xl font-bold mb-6">Edit Product</h2>

      {message.text && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message.text}</div>}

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
          <div>
            <label className="text-xs text-text-muted uppercase font-semibold">Category</label>
            <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm">
              <option value="">None</option>
              {categories.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-text-muted uppercase font-semibold">Image URL</label>
            <input 
              type="url" 
              placeholder="https://example.com/product-image.jpg" 
              value={form.imageUrl} 
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} 
              className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm" 
            />
            {form.imageUrl && (
              <div className="mt-2">
                <img src={form.imageUrl} alt="Preview" className="h-16 w-16 object-contain rounded border border-gray-100 p-1" onError={(e) => (e.currentTarget.style.display = 'none')} />
              </div>
            )}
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
            <button onClick={() => { setVariantForm({ id: "", sku: "", strength: "", packSize: "", price: "" }); setShowVariant(!showVariant); }} className="px-3 py-1.5 text-sm border border-primary text-primary rounded-lg hover:bg-primary/5">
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
              <button onClick={saveVariant} className="px-4 py-1.5 bg-primary text-white text-xs rounded-lg hover:bg-primary-light">{variantForm.id ? "Save" : "Create"}</button>
            </div>
          )}

          <div className="space-y-2 text-sm">
            {product.variants?.map((v: any) => {
              const priceVal = parseFloat(v.price);
              const displayPrice = isNaN(priceVal) ? 0 : priceVal;
              return (
                <div key={v.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                  <div>
                    <span className="font-mono text-xs font-medium">{v.sku}</span>
                    {v.strength && <span className="ml-2 text-text-muted">{v.strength}</span>}
                    {v.packSize && <span className="ml-1 text-text-muted">×{v.packSize}</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-primary">£{displayPrice.toFixed(2)}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${v.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100"}`}>{v.status}</span>
                    <button onClick={() => editVariant(v)} className="text-primary text-xs hover:underline">Edit</button>
                    <button onClick={() => deleteVariant(v.id)} className="text-error text-xs hover:underline">Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
