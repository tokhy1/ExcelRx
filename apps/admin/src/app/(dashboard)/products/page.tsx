"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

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
  const [form, setForm] = useState({ name: "", slug: "", description: "", isPrescriptionOnly: false, status: "draft" });
  const [message, setMessage] = useState("");
  const limit = 20;

  const fetchProducts = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());

    apiFetch<{ items: ProductItem[]; total: number }>(`/admin/products?${params}`)
      .then((data) => { setProducts(data.items); setTotal(data.total); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchProducts(); }, [page]);

  async function createProduct() {
    setMessage("");
    try {
      await apiFetch("/admin/products", { method: "POST", body: JSON.stringify(form) });
      setShowCreate(false);
      setForm({ name: "", slug: "", description: "", isPrescriptionOnly: false, status: "draft" });
      setMessage("Product created");
      fetchProducts();
    } catch (err: any) { setMessage(err.message || "Failed"); }
  }

  async function deleteProduct(id: string) {
    if (!confirm("Archive this product?")) return;
    await apiFetch(`/admin/products/${id}`, { method: "DELETE" });
    fetchProducts();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Products</h2>
        <button onClick={() => setShowCreate(!showCreate)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">
          {showCreate ? "Cancel" : "New Product"}
        </button>
      </div>

      {message && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.includes("Failed") ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message}</div>}

      {showCreate && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6">
          <h3 className="font-semibold mb-4">New Product</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
            <input placeholder="Slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
            <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="px-3 py-2 border rounded-lg text-sm md:col-span-2" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPrescriptionOnly} onChange={(e) => setForm({ ...form, isPrescriptionOnly: e.target.checked })} /> Prescription Only</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
              <option value="draft">Draft</option>
              <option value="active">Active</option>
            </select>
          </div>
          <button onClick={createProduct} className="mt-4 px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Create</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Product</th>
              <th className="text-left px-5 py-3">Slug</th>
              <th className="text-left px-5 py-3">Type</th>
              <th className="text-left px-5 py-3">Variants</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             products.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">No products</td></tr> :
             products.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-5 py-3 font-medium">{p.name}</td>
                <td className="px-5 py-3 text-text-muted text-xs font-mono">{p.slug}</td>
                <td className="px-5 py-3">{p.isPrescriptionOnly ? <span className="text-xs text-accent font-medium">POM</span> : <span className="text-xs text-text-muted">OTC</span>}</td>
                <td className="px-5 py-3 text-sm">{p.variants?.length || 0} variant(s)</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>{p.status}</span></td>
                <td className="px-5 py-3 text-right space-x-2">
                  <Link href={`/products/${p.id}`} className="text-primary text-xs hover:underline">Edit</Link>
                  <button onClick={() => deleteProduct(p.id)} className="text-error text-xs hover:underline">Archive</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
