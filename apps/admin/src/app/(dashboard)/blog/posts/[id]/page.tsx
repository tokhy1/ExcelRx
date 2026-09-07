"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { MarkdownEditor } from "@/components/markdown-editor";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ImageUploader } from "@/components/media/image-uploader";
import {
  FileText,
  ArrowLeft,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Tag,
  FolderTree,
  Image as ImageIcon,
} from "lucide-react";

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
  metadata?: string | Record<string, unknown> | null;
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
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [content, setContent] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tagInput, setTagInput] = useState("");

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      apiFetch<BlogPost>(`/admin/blog/posts/${params.id}`),
      apiFetch<BlogCategory[] | { items: BlogCategory[] }>(`/admin/blog/categories`).catch(() => []),
    ])
      .then(([data, cats]) => {
        setP(data);
        if (Array.isArray(cats)) setCategories(cats);
        else if (cats && Array.isArray((cats as any).items)) setCategories((cats as any).items);

        if (data.content) {
          if (typeof data.content === "string") setContent(data.content);
          else if (
            "format" in data.content &&
            data.content.format === "markdown" &&
            typeof data.content.body === "string"
          ) {
            setContent(data.content.body);
          } else {
            setContent(JSON.stringify(data.content, null, 2));
          }
        }
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, [params.id]);

  async function save(key: string, val: string | null) {
    setMessage({ text: "", type: "success" });
    try {
      const body: any = {};
      if (key === "content") {
        body.content = { format: "markdown", body: val };
      } else {
        body[key] = val;
      }
      const updated = await apiFetch<BlogPost>(`/admin/blog/posts/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setP({ ...p, ...updated });
      setMessage({ text: "Changes saved successfully", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save", type: "error" });
    }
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
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save tags", type: "error" });
    }
  }

  function addTag() {
    const name = tagInput.trim();
    if (!name) return;
    if (!p) return;
    const existingTags = p.tags || [];
    const alreadyExists = existingTags.some(
      (t) => t.name.toLowerCase() === name.toLowerCase()
    );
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
    const slug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setP((prev) => (prev ? { ...prev, slug } : prev));
    try {
      await apiFetch(`/admin/blog/posts/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: val, slug }),
      });
      setMessage({ text: "Saved title and slug", type: "success" });
    } catch (err: unknown) {
      setMessage({
        text: (err as Error).message || "Failed to update title and slug",
        type: "error",
      });
    }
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-80">
        <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
      </div>
    );
  }

  if (!p) {
    return <div className="text-center py-20 text-xs text-ink-muted">Article not found.</div>;
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <ConfirmDialog
        open={confirmDelete}
        title="Delete Blog Article"
        message="Are you sure you want to permanently delete this article? This will remove it from the patient medical blog."
        variant="danger"
        confirmLabel="Delete Article"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      {/* Header */}
      <div>
        <Link
          href="/blog/posts"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary mb-2 transition-colors"
        >
          <ArrowLeft className="size-3.5" /> Back to Articles
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
              Edit: {p.title}
            </h2>
            <p className="text-xs font-mono text-ink-muted">/blog/{p.slug}</p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-all shadow-xs"
          >
            <Trash2 className="size-4" />
            <span>Delete Article</span>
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

      {/* Main Edit Form Card */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Article Title
            </label>
            <input
              value={p.title || ""}
              onChange={(e) => setP({ ...p, title: e.target.value })}
              onBlur={(e) => handleTitleChange(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              URL Slug
            </label>
            <input
              value={p.slug || ""}
              onChange={(e) => setP({ ...p, slug: e.target.value })}
              onBlur={(e) => save("slug", e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
              Category
            </label>
            <select
              value={p.categoryId || ""}
              onChange={(e) => save("categoryId", e.target.value || null)}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            >
              <option value="">None (Uncategorized)</option>
              {categories.map((c) => (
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
              value={p.status || "draft"}
              onChange={(e) => {
                setP({ ...p, status: e.target.value });
                save("status", e.target.value);
              }}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
            >
              <option value="draft">Draft (Private)</option>
              <option value="published">Published (Live on Patient Blog)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
            Summary Excerpt
          </label>
          <textarea
            value={p.excerpt || ""}
            onChange={(e) => setP({ ...p, excerpt: e.target.value })}
            onBlur={(e) => save("excerpt", e.target.value)}
            rows={2}
            className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none resize-none"
          />
        </div>

        {/* Featured Cover Image */}
        <div>
          <ImageUploader
            label="Featured Cover Image"
            helperText="Recommended 1200x630 (16:9), up to 5MB"
            uploadEndpoint={`/admin/upload/blog/${params.id}/image`}
            currentImageUrl={
              (() => {
                if (!p?.metadata) return null;
                if (typeof p.metadata === "string") {
                  try {
                    return JSON.parse(p.metadata)?.coverImageUrl || null;
                  } catch {
                    return null;
                  }
                }
                return (p.metadata as any)?.coverImageUrl || null;
              })()
            }
            aspectRatio="landscape"
            onUploadComplete={(res) => {
              setMessage({ text: "Cover image uploaded successfully", type: "success" });
              fetchData();
            }}
            onRemove={async () => {
              try {
                let currentMeta: Record<string, unknown> = {};
                if (p?.metadata) {
                  if (typeof p.metadata === "string") {
                    try {
                      currentMeta = JSON.parse(p.metadata);
                    } catch {}
                  } else {
                    currentMeta = { ...(p.metadata as Record<string, unknown>) };
                  }
                }
                const updatedMeta = { ...currentMeta, coverImageUrl: null, coverImageKey: null };
                await save("metadata", JSON.stringify(updatedMeta));
                setMessage({ text: "Cover image removed", type: "success" });
                fetchData();
              } catch (err: unknown) {
                setMessage({ text: (err as Error).message || "Failed to remove cover image", type: "error" });
              }
            }}
          />
        </div>

        {/* Tags */}
        <div>
          <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
            Topics & Tags
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {(p.tags || []).map((t) => (
              <span
                key={t.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-accent-brand/10 text-accent-brand rounded-full"
              >
                <Tag className="size-3" />
                {t.name}
                <button
                  type="button"
                  onClick={() => removeTag(t.id)}
                  className="hover:text-ink-primary ml-0.5 font-bold"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
          <input
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            onBlur={addTag}
            placeholder="Type tag and press Enter..."
            className="w-full max-w-xs p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
          />
        </div>

        {/* Markdown Content */}
        <div>
          <label className="block text-xs font-bold text-ink-muted uppercase mb-2">
            Article Content (Markdown)
          </label>
          <MarkdownEditor
            value={content}
            onChange={setContent}
            label=""
            placeholder="Write clinical advice and markdown body..."
          />
          <div className="pt-3 flex justify-end">
            <button
              type="button"
              onClick={() => save("content", content)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
            >
              <Save className="size-3.5" />
              <span>Save Article Content</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
