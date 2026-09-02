"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { formatDate } from "@/lib/format";
import { MarkdownEditor } from "@/components/markdown-editor";
import {
  FileText,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FolderTree,
  Tag,
} from "lucide-react";

interface Post {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: string;
  publishedAt: string | null;
  createdAt: string;
  authorEmail: string | null;
  categoryName: string | null;
}

export default function BlogPostsPage() {
  const [items, setItems] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    categoryId: "",
    status: "draft",
  });
  const [categories, setCategories] = useState<any[]>([]);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });

  const fetch = () => {
    setLoading(true);
    apiFetch<{ items: Post[] }>("/admin/blog/posts")
      .then((d) => setItems(d.items))
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load posts", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch();
    apiFetch<any[]>("/admin/blog/categories")
      .then(setCategories)
      .catch(() => {});
  }, []);

  function handleTitleChange(title: string) {
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setForm({ ...form, title, slug });
  }

  async function create() {
    setMessage({ text: "", type: "success" });
    if (!form.title || !form.slug) {
      setMessage({ text: "Title and slug are required", type: "error" });
      return;
    }
    try {
      await apiFetch("/admin/blog/posts", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          content: form.content
            ? { format: "markdown", body: form.content }
            : { format: "markdown", body: "" },
        }),
      });
      setShowForm(false);
      setForm({ title: "", slug: "", excerpt: "", content: "", categoryId: "", status: "draft" });
      setMessage({ text: "Article created successfully", type: "success" });
      fetch();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to create post", type: "error" });
    }
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Health & Medical Journal
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Editorial content, clinical health advice, and patient education guides
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
        >
          {showForm ? "Cancel" : <><Plus className="size-4" /> New Article</>}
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

      {/* New Article Form */}
      {showForm && (
        <div className="rounded-3xl border border-accent-brand/30 bg-surface-brand p-6 sm:p-8 shadow-md space-y-4 animate-slide-up">
          <div className="flex items-center gap-2 pb-3 border-b border-accent-brand/20">
            <FileText className="size-5 text-accent-brand" />
            <h3 className="text-base font-extrabold text-ink-primary">Draft New Editorial Article</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Article Title *
              </label>
              <input
                placeholder="e.g. Understanding Modern Weight Loss Treatments"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                URL Slug *
              </label>
              <input
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-mono text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Short Excerpt / Summary
            </label>
            <textarea
              placeholder="Brief preview summary..."
              value={form.excerpt}
              onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none resize-none"
              rows={2}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Article Content (Markdown)
            </label>
            <MarkdownEditor
              value={form.content}
              onChange={(val) => setForm({ ...form, content: val })}
              label=""
              placeholder="Write clinical advice and rich markdown body..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Journal Category
              </label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
              >
                <option value="">General Health (Uncategorized)</option>
                {categories.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Publishing Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
              >
                <option value="draft">Draft (Hidden)</option>
                <option value="published">Published (Live on Public Blog)</option>
              </select>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={create}
              className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary"
            >
              Create Article
            </button>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Title</th>
                <th className="py-3.5 px-3">Category</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3">Created</th>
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
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-xs text-ink-muted">
                    No editorial articles found. Click &quot;New Article&quot; to publish health guidance.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3 font-bold text-xs text-ink-primary">
                      <div className="flex items-center gap-2">
                        <FileText className="size-4 text-accent-brand shrink-0" />
                        <span>{p.title}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-secondary">
                      {p.categoryName || <span className="text-ink-muted">—</span>}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${
                          p.status === "published"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-muted">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <Link
                        href={`/blog/posts/${p.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-accent-brand/10 text-accent-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all"
                      >
                        <Edit className="size-3.5" />
                        <span>Edit Post</span>
                      </Link>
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
