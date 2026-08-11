"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

interface Post { id: string; title: string; slug: string; excerpt: string | null; status: string; publishedAt: string | null; createdAt: string; authorEmail: string | null; categoryName: string | null; }

export default function BlogPostsPage() {
  const [items, setItems] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", slug: "", excerpt: "", content: "", categoryId: "", status: "draft" });
  const [categories, setCategories] = useState<any[]>([]);
  const [message, setMessage] = useState("");

  const fetch = () => {
    apiFetch<{ items: Post[] }>("/admin/blog/posts")
      .then((d) => setItems(d.items))
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); apiFetch<any[]>("/admin/blog/categories").then(setCategories).catch(() => {}); }, []);

  async function create() {
    setMessage("");
    try {
      await apiFetch("/admin/blog/posts", { method: "POST", body: JSON.stringify({ ...form, content: form.content ? JSON.parse(form.content) : {} }) });
      setShowForm(false);
      setForm({ title: "", slug: "", excerpt: "", content: "", categoryId: "", status: "draft" });
      fetch();
    } catch (err: any) { setMessage(err.message); }
  }

  async function remove(id: string) {
    if (!confirm("Delete?")) return;
    await apiFetch(`/admin/blog/posts/${id}`, { method: "DELETE" });
    fetch();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Blog Posts</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">{showForm ? "Cancel" : "New Post"}</button>
      </div>
      {message && <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-red-50 text-error">{message}</div>}
      {showForm && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6 space-y-3">
          <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <input placeholder="Slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
          <textarea placeholder="Excerpt" value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" rows={2} />
          <textarea placeholder="Content (JSON)" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm font-mono text-xs" rows={3} />
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
            <option value="">No Category</option>
            {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
            <option value="draft">Draft</option><option value="published">Published</option>
          </select>
          <button onClick={create} className="px-4 py-2 bg-primary text-white text-sm rounded-lg">Create</button>
        </div>
      )}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr><th className="text-left px-5 py-3">Title</th><th className="text-left px-5 py-3">Category</th><th className="text-left px-5 py-3">Status</th><th className="text-left px-5 py-3">Created</th><th className="text-right px-5 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="px-5 py-8 text-center">Loading...</td></tr> :
             items.map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3 font-medium">{p.title}</td>
                <td className="px-5 py-3 text-text-muted text-xs">{p.categoryName || "—"}</td>
                <td className="px-5 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.status === "published" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>{p.status}</span></td>
                <td className="px-5 py-3 text-text-muted text-xs">{new Date(p.createdAt).toLocaleDateString("en-GB")}</td>
                <td className="px-5 py-3 text-right">
                  <Link href={`/blog/posts/${p.id}`} className="text-primary text-xs hover:underline mr-2">Edit</Link>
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
