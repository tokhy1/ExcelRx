"use client";

import { useEffect, useState, useParams } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

export default function CmsPageEdit() {
  const params = useParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const fetch = () => {
    apiFetch(`/admin/cms/pages/${params.id}`).then(setP).catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { fetch(); }, [params.id]);

  async function save(key: string, val: string) {
    setMessage("");
    try {
      await apiFetch(`/admin/cms/pages/${params.id}`, { method: "PATCH", body: JSON.stringify({ [key]: val }) });
      setMessage("Saved");
      fetch();
    } catch (err: any) { setMessage(err.message); }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!p) return <div className="text-center py-12">Page not found</div>;

  return (
    <div>
      <Link href="/cms/pages" className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back</Link>
      <h2 className="text-2xl font-bold mb-6">Edit Page: {p.title}</h2>
      {message && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.includes("error") || message.includes("Failed") ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message}</div>}
      <div className="bg-white rounded-xl shadow-card p-5 space-y-4">
        <div><label className="text-xs text-text-muted uppercase font-semibold">Title</label>
          <input defaultValue={p.title} onBlur={(e) => save("title", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm" /></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Slug</label>
          <input defaultValue={p.slug} onBlur={(e) => save("slug", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono" /></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Content (JSON)</label>
          <textarea defaultValue={JSON.stringify(p.content, null, 2)} onBlur={(e) => save("content", e.target.value)} rows={8} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono" /></div>
        <div><label className="text-xs text-text-muted uppercase font-semibold">Status</label>
          <select defaultValue={p.status} onChange={(e) => save("status", e.target.value)} className="mt-1 px-3 py-2 border rounded-lg text-sm">
            <option value="draft">Draft</option><option value="published">Published</option>
          </select></div>
        {p.blocks?.length > 0 && (
          <div><h3 className="font-semibold mb-2 mt-4">Content Blocks ({p.blocks.length})</h3>
            {p.blocks.map((b: any) => (
              <div key={b.id} className="p-3 mb-2 bg-gray-50 rounded-lg text-sm">
                <span className="font-medium">{b.type}</span> — <span className="text-text-muted">Order: {b.orderIndex}</span>
                <pre className="text-xs mt-1 font-mono whitespace-pre-wrap">{JSON.stringify(b.data, null, 2)}</pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
