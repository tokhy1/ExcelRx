"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { MarkdownEditor } from "@/components/markdown-editor";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface BlogTag {
  id: string;
  name: string;
}

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | { format?: string; body?: string } | Record<string, unknown> | null;
  categoryId: string | null;
  status: string;
  tags?: BlogTag[];
}

interface BlogCategory {
  id: string;
  name: string;
}

export default function BlogPostEdit() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [p, setP] = useState<BlogPost | null>(null);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [content, setContent] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tagInput, setTagInput] = useState("");

  const fetchData = () => {
    Promise.all([
      apiFetch<BlogPost>(`/admin/blog/posts/${params.id}`),
      apiFetch<BlogCategory[] | { items: BlogCategory[] }>(`/admin/blog/categories`).catch(() => [])
    ]).then(([data, cats]) => {
      setP(data);
      if (Array.isArray(cats)) setCategories(cats);
      else if (cats && Array.isArray(cats.items)) setCategories(cats.items);
      
      if (data.content) {
        if (typeof data.content === "string") setContent(data.content);
        else if ("format" in data.content && data.content.format === "markdown" && typeof data.content.body === "string") setContent(data.content.body);
        else setContent(JSON.stringify(data.content, null, 2));
      }
    }).catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" })).finally(() => setLoading(false));
  };
  useEffect(() => { fetchData(); }, [params.id]);

  async function save(key: string, val: string | null) {
    setMessage({ text: "", type: "success" });
    try {
      const body: any = {};
      if (key === "content") {
        body.content = { format: "markdown", body: val };
      } else {
        body[key] = val;
      }
      const updated = await apiFetch<BlogPost>(`/admin/blog/posts/${params.id}`, { method: "PATCH", body: JSON.stringify(body) });
      setP({ ...p, ...updated });
      setMessage({ text: "Saved", type: "success" });
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to save", type: "error" }); }
  }

  async function saveTags(tags: string[]) {
    setMessage({ text: "", type: "success" });
    try {
      const updated = await apiFetch<BlogPost>(`/admin/blog/posts/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ tags }),
      });
      setP({ ...p, ...updated });
      setMessage({ text: "Tags saved", type: "success" });
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to save tags", type: "error" }); }
  }

  function addTag() {
    const name = tagInput.trim();
    if (!name) return;
    if (!p) return;
    const existingTags = p.tags || [];
    const alreadyExists = existingTags.some((t) => t.name.toLowerCase() === name.toLowerCase());
    if (alreadyExists) {
      setTagInput("");
      return;
    }
    const newTags = [...existingTags, { id: `temp-${Date.now()}`, name }];
    setP({ ...p, tags: newTags });
    setTagInput("");
    saveTags(newTags.map((t) => t.name));
  }

  function removeTag(tagId: string) {
    if (!p) return;
    const newTags = (p.tags || []).filter((t) => t.id !== tagId);
    setP({ ...p, tags: newTags });
    saveTags(newTags.map((t) => t.name));
  }

  function handleTagKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag();
    }
  }

  async function handleTitleChange(val: string) {
    if (!p) return;
    setP({ ...p, title: val });
    const slug = val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setP((prev) => prev ? { ...prev, slug } : prev);
    try {
      await apiFetch(`/admin/blog/posts/${params.id}`, { 
        method: "PATCH", 
        body: JSON.stringify({ title: val, slug }) 
      });
      setMessage({ text: "Saved title and slug", type: "success" });
    } catch (err: unknown) { setMessage({ text: (err as Error).message || "Failed to update title and slug", type: "error" }); }
  }

  async function handleDelete() {
    try {
      await apiFetch(`/admin/blog/posts/${params.id}`, { method: "DELETE" });
      router.push("/blog/posts");
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to delete", type: "error" });
      setConfirmDelete(false);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!p) return <div className="text-center py-12">Post not found</div>;

  return (
    <div>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete Post"
        message="Are you sure you want to delete this blog post? This action cannot be undone."
        variant="danger"
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      <Link href="/blog/posts" className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back</Link>
      
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Edit: {p.title}</h2>
        <button onClick={() => setConfirmDelete(true)} className="px-4 py-2 bg-red-50 text-error text-sm rounded-lg hover:bg-red-100 transition-colors">
          Delete Post
        </button>
      </div>
      
      {message.text && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message.text}</div>}
      
      <div className="bg-white rounded-xl shadow-card p-5 space-y-4">
        <div><label className="text-xs text-text-muted uppercase font-semibold">Title</label>
          <input value={p.title || ""} onChange={(e) => setP({ ...p, title: e.target.value })} onBlur={(e) => handleTitleChange(e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm" /></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Slug</label>
          <input value={p.slug || ""} onChange={(e) => setP({ ...p, slug: e.target.value })} onBlur={(e) => save("slug", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono" /></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Category</label>
          <select value={p.categoryId || ""} onChange={(e) => save("categoryId", e.target.value || null)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm">
            <option value="">None</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Excerpt</label>
          <textarea value={p.excerpt || ""} onChange={(e) => setP({ ...p, excerpt: e.target.value })} onBlur={(e) => save("excerpt", e.target.value)} rows={2} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm" /></div>
        <div>
          <label className="text-xs text-text-muted uppercase font-semibold">Tags</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {(p.tags || []).map((t) => (
              <span key={t.id} className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-primary/10 text-primary rounded-full">
                {t.name}
                <button onClick={() => removeTag(t.id)} className="ml-1 hover:text-error font-bold">&times;</button>
              </span>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={addTag}
              placeholder="Type a tag and press Enter"
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            />
          </div>
        </div>
        <MarkdownEditor
          value={content}
          onChange={setContent}
          label="Content (Markdown)"
          placeholder="Write your blog post content here..."
        />
        <button onClick={() => save("content", content)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Save Content</button>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Status</label>
          <select value={p.status || "draft"} onChange={(e) => { setP({ ...p, status: e.target.value }); save("status", e.target.value); }} className="mt-1 px-3 py-2 border rounded-lg text-sm">
            <option value="draft">Draft</option><option value="published">Published</option>
          </select></div>
      </div>
    </div>
  );
}
