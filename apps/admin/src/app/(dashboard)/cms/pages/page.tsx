"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";

interface Page { id: string; title: string; slug: string; status: string; publishedAt: string | null; updatedAt: string; }

export default function CmsPagesPage() {
  const [items, setItems] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", slug: "", status: "draft" });
  const [message, setMessage] = useState("");

  const fetch = () => {
    apiFetch<{ items: Page[] }>("/admin/cms/pages")
      .then((d) => setItems(d.items))
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, []);

  async function create() {
    setMessage("");
    if (!form.title || !form.slug) {
      setMessage("Title and slug are required");
      return;
    }
    try {
      await apiFetch("/admin/cms/pages", { method: "POST", body: JSON.stringify(form) });
      setShowForm(false);
      setForm({ title: "", slug: "", status: "draft" });
      fetch();
    } catch (err: unknown) { setMessage((err as Error).message || "Failed to create page"); }
  }

  async function remove(id: string) {
    if (!confirm("Delete this page? This will also delete all associated blocks.")) return;
    await apiFetch(`/admin/cms/pages/${id}`, { method: "DELETE" });
    fetch();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">CMS Pages</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">{showForm ? "Cancel" : "New Page"}</button>
      </div>
      {message && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-red-50 text-error">{message}</div>}
      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <h3 className="font-semibold">Create New CMS Page</h3>
          <p className="text-sm text-text-muted">Add page content by editing the page after creation.</p>
          <input placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <input placeholder="Slug *" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm font-mono" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
          <button onClick={create} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Create Page</button>
        </div>
      )}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr><th className="text-left px-5 py-3">Title</th><th className="text-left px-5 py-3">Slug</th><th className="text-left px-5 py-3">Status</th><th className="text-left px-5 py-3">Updated</th><th className="text-right px-5 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No CMS pages yet. Create one to get started.</td></tr> :
             items.map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3 font-medium">{p.title}</td>
                <td className="px-5 py-3 text-text-muted text-xs font-mono">{p.slug}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.status === "published" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>{p.status}</span></td>
                <td className="px-5 py-3 text-text-muted text-xs">{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString("en-GB") : "—"}</td>
                <td className="px-5 py-3 text-right">
                  <Link href={`/cms/pages/${p.id}`} className="text-primary text-xs hover:underline mr-2">Edit Blocks</Link>
                  <button onClick={() => remove(p.id)} className="text-error text-xs hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
