"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { MarkdownEditor } from "@/components/markdown-editor";

export default function BlogPostEdit() {
  const params = useParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [content, setContent] = useState("");

  const fetch = () => {
    apiFetch(`/admin/blog/posts/${params.id}`).then((data) => {
      setP(data);
      if (data.content) {
        if (typeof data.content === "string") {
          setContent(data.content);
        } else if (data.content.format === "markdown") {
          setContent(data.content.body || "");
        } else {
          setContent(JSON.stringify(data.content, null, 2));
        }
      }
    }).catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, [params.id]);

  async function save(key: string, val: string) {
    setMessage("");
    try {
      const body: any = {};
      if (key === "content") {
        body.content = { format: "markdown", body: val };
      } else {
        body[key] = val;
      }
      await apiFetch(`/admin/blog/posts/${params.id}`, { method: "PATCH", body: JSON.stringify(body) });
      setMessage("Saved");
      fetch();
    } catch (err: any) { setMessage(err.message); }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!p) return <div className="text-center py-12">Post not found</div>;

  return (
    <div>
      <Link href="/blog/posts" className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back</Link>
      <h2 className="text-2xl font-bold mb-6">Edit: {p.title}</h2>
      {message && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.includes("error") || message.includes("Failed") ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message}</div>}
      <div className="bg-white rounded-xl shadow-card p-5 space-y-4">
        <div><label className="text-xs text-text-muted uppercase font-semibold">Title</label>
          <input defaultValue={p.title} onBlur={(e) => save("title", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm" /></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Slug</label>
          <input defaultValue={p.slug} onBlur={(e) => save("slug", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono" /></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Excerpt</label>
          <textarea defaultValue={p.excerpt || ""} onBlur={(e) => save("excerpt", e.target.value)} rows={2} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm" /></div>
        <MarkdownEditor
          value={content}
          onChange={setContent}
          label="Content (Markdown)"
          placeholder="Write your blog post content here..."
        />
        <button onClick={() => save("content", content)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Save Content</button>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Status</label>
          <select defaultValue={p.status} onChange={(e) => save("status", e.target.value)} className="mt-1 px-3 py-2 border rounded-lg text-sm">
            <option value="draft">Draft</option><option value="published">Published</option>
          </select></div>
        {p.tags?.length > 0 && <div><span className="text-xs text-text-muted">Tags:</span> {p.tags.map((t: any) => <span key={t.id} className="ml-1 px-2 py-0.5 text-xs bg-primary/10 text-primary rounded-full">{t.name}</span>)}</div>}
      </div>
    </div>
  );
}
