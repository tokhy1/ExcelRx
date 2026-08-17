"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pagination } from "@/components/pagination";
import { useDebounce } from "@/hooks/use-debounce";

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
  const [form, setForm] = useState({ name: "", slug: "", description: "", isPrescriptionOnly: false, status: "draft", imageUrl: "" });
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const limit = 20;

  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const debouncedSearch = useDebounce(search, 500);

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("limit", limit.toString());
    params.set("offset", (page * limit).toString());

    apiFetch<{ items: ProductItem[]; total: number }>(`/admin/products?${params}`)
      .then((data) => { setProducts(data.items); setTotal(data.total); })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load products", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, debouncedSearch]);

  function handleNameChange(name: string) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setForm({ ...form, name, slug });
  }

  async function createProduct() {
    if (!form.name.trim()) { setMessage({ text: "Name is required", type: "error" }); return; }
    if (!form.slug.trim()) { setMessage({ text: "Slug is required", type: "error" }); return; }
    try {
      const payload: any = { ...form };
      if (form.imageUrl) {
        payload.metadata = { imageUrl: form.imageUrl };
      }
      await apiFetch("/admin/products", { method: "POST", body: JSON.stringify(payload) });
      setShowCreate(false);
      setForm({ name: "", slug: "", description: "", isPrescriptionOnly: false, status: "draft", imageUrl: "" });
      setMessage({ text: "Product created", type: "success" });
      loadData();
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed", type: "error" }); }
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
        <h2 className="text-2xl font-bold">Products</h2>
        <button onClick={() => setShowCreate(!showCreate)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">
          {showCreate ? "Cancel" : "New Product"}
        </button>
      </div>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-4 mb-6">
        <div className="flex flex-wrap gap-3">
          <input type="text" placeholder="Search products..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            onKeyDown={(e) => e.key === "Enter" && loadData()}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <button onClick={loadData} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Search</button>
        </div>
      </div>

      {showCreate && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6">
          <h3 className="font-semibold mb-4">New Product</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="prod-name" className="text-xs text-text-muted block mb-1">Name *</label>
              <input id="prod-name" placeholder="Product name" value={form.name} onChange={(e) => handleNameChange(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label htmlFor="prod-slug" className="text-xs text-text-muted block mb-1">Slug *</label>
              <input id="prod-slug" placeholder="product-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="prod-desc" className="text-xs text-text-muted block mb-1">Description</label>
              <input id="prod-desc" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="prod-img" className="text-xs text-text-muted block mb-1">Image URL</label>
              <input id="prod-img" type="url" placeholder="https://example.com/image.jpg" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isPrescriptionOnly} onChange={(e) => setForm({ ...form, isPrescriptionOnly: e.target.checked })} className="rounded" /> Prescription Only</label>
            <div>
              <label htmlFor="prod-status" className="text-xs text-text-muted block mb-1">Status</label>
              <select id="prod-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
                <option value="draft">Draft</option>
                <option value="active">Active</option>
              </select>
            </div>
          </div>
          <button onClick={createProduct} className="mt-4 px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Create</button>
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
             products.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-text-muted">No products found</td></tr> :
             products.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-5 py-3 font-medium">{p.name}</td>
                <td className="px-5 py-3 text-text-muted text-xs font-mono">{p.slug}</td>
                <td className="px-5 py-3">{p.isPrescriptionOnly ? <span className="text-xs text-accent font-medium">POM</span> : <span className="text-xs text-text-muted">OTC</span>}</td>
                <td className="px-5 py-3 text-sm">{p.variants?.length || 0} variant(s)</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>{p.status}</span></td>
                <td className="px-5 py-3 text-right space-x-2">
                  <Link href={`/products/${p.id}`} className="text-primary text-xs hover:underline font-medium">Edit</Link>
                  <button onClick={() => confirmDelete(p.id, p.name)} className="text-error text-xs hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  );
}
