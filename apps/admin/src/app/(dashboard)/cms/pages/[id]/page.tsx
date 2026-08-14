"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

interface Block {
  id: string;
  type: string;
  data: any;
  orderIndex: number;
}

interface Page {
  id: string;
  title: string;
  slug: string;
  content: any;
  status: string;
  publishedAt: string | null;
  updatedAt: string;
  blocks: Block[];
}

export default function CmsPageEdit() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [page, setPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [blockForm, setBlockForm] = useState({
    type: "hero",
    heading: "",
    subheading: "",
    cta: "",
  });
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);

  const fetch = () => {
    apiFetch(`/admin/cms/pages/${params.id}`)
      .then(setPage)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, [params.id]);

  async function saveField(key: string, value: any) {
    setMessage("");
    try {
      await apiFetch(`/admin/cms/pages/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ [key]: value }),
      });
      setMessage("Saved");
      fetch();
    } catch (err: any) {
      setMessage(err.message || "Failed to save");
    }
  }

  async function addBlock() {
    if (!blockForm.heading && !blockForm.subheading) {
      setMessage("Please fill in required fields");
      return;
    }

    const blockData: any = {};
    if (blockForm.type === "hero") {
      blockData.heading = blockForm.heading;
      blockData.subheading = blockForm.subheading;
      blockData.cta = blockForm.cta;
    } else if (blockForm.type === "faq") {
      blockData.title = blockForm.faqTitle || "FAQ";
      blockData.faqs = blockForm.faqQuestions ? blockForm.faqQuestions.split("\n\n").filter((q: string) => q.trim()).map((q: string) => {
        const parts = q.split("\n");
        return { q: parts[0], a: parts.slice(1).join("\n") };
      }) : [];
    }

    try {
      await apiFetch(`/admin/cms/pages/${params.id}/blocks`, {
        method: "POST",
        body: JSON.stringify({ type: blockForm.type, data: blockData }),
      });
      setShowBlockForm(false);
      setBlockForm({ type: "hero", heading: "", subheading: "", cta: "" });
      setMessage("");
      fetch();
    } catch (err: any) {
      setMessage(err.message);
    }
  }

  async function deleteBlock(blockId: string) {
    if (!confirm("Delete this block?")) return;
    await apiFetch(`/admin/cms/blocks/${blockId}`, { method: "DELETE" });
    fetch();
  }

  const blockTypes = [
    { type: "hero", label: "Hero Section", fields: ["heading", "subheading", "cta"] },
    { type: "features", label: "Features Grid", fields: [] },
    { type: "faq", label: "FAQ Section", fields: ["faqTitle", "faqQuestions"] },
  ];

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!page) return <div className="text-center py-12">Page not found</div>;

  return (
    <div>
      <Link href="/cms/pages" className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back to Pages</Link>
      <h2 className="text-2xl font-bold mb-6">Edit Page: {page.title}</h2>
      {message && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.includes("error") || message.includes("Failed") ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-card p-5 space-y-4">
          <h3 className="font-semibold border-b pb-2">Basic Info</h3>
          <div><label className="text-xs text-text-muted uppercase font-semibold">Title</label>
            <input defaultValue={page.title} onBlur={(e) => saveField("title", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm" />
          </div>
          <div><label className="text-xs text-text-muted uppercase font-semibold">Slug</label>
            <input defaultValue={page.slug} onBlur={(e) => saveField("slug", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono" />
          </div>
          <div><label className="text-xs text-text-muted uppercase font-semibold">Status</label>
            <select defaultValue={page.status} onChange={(e) => saveField("status", e.target.value)} className="mt-1 px-3 py-2 border rounded-lg text-sm">
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </div>
          <button onClick={() => saveField("status", page.status === "published" ? "draft" : "published")} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">
            {page.status === "published" ? "Unpublish" : "Publish"}
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold border-b pb-2">Content Blocks ({page.blocks?.length || 0})</h3>
            {!editingBlockId && (
              <button onClick={() => setShowBlockForm(!showBlockForm)} className="px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary-light">
                {showBlockForm ? "Cancel" : "Add Block"}
              </button>
            )}
          </div>

          {showBlockForm && !editingBlockId && (
            <div className="mb-4 p-4 border border-gray-200 rounded-lg bg-gray-50 space-y-3">
              <h5 className="font-medium text-sm">Add New Block</h5>
              <select value={blockForm.type} onChange={(e) => {
                const newType = e.target.value;
                setBlockForm({ type: newType, heading: "", subheading: "", cta: "", faqTitle: "", faqQuestions: "" });
              }} className="w-full px-3 py-2 border rounded-lg text-sm">
                <option value="hero">Hero Section</option>
                <option value="faq">FAQ Section</option>
              </select>

              {blockForm.type === "hero" && (
                <>
                  <input placeholder="Heading *" value={blockForm.heading} onChange={(e) => setBlockForm({ ...blockForm, heading: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  <input placeholder="Subheading" value={blockForm.subheading} onChange={(e) => setBlockForm({ ...blockForm, subheading: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  <input placeholder="CTA Button Text" value={blockForm.cta} onChange={(e) => setBlockForm({ ...blockForm, cta: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                </>
              )}

              {blockForm.type === "faq" && (
                <>
                  <input placeholder="Section Title" value={blockForm.faqTitle} onChange={(e) => setBlockForm({ ...blockForm, faqTitle: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  <textarea placeholder="Q&A pairs (one per line, Q and A on separate lines)" value={blockForm.faqQuestions} onChange={(e) => setBlockForm({ ...blockForm, faqQuestions: e.target.value })} rows={6} className="w-full px-3 py-2 border rounded-lg text-sm font-mono text-xs" />
                </>
              )}

              <button onClick={addBlock} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light w-full">Add Block</button>
            </div>
          )}

          {page.blocks && page.blocks.length > 0 ? (
            <div className="space-y-3">
              {page.blocks.map((block) => (
                <div key={block.id} className="p-4 border border-gray-200 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-mono text-text-muted">#{block.orderIndex}</span>
                        <span className="font-medium capitalize">{block.type.replace("_", " ")}</span>
                      </div>
                      {block.type === "hero" && block.data?.heading && (
                        <p className="text-sm text-text-secondary">{block.data.heading}</p>
                      )}
                      {block.type === "faq" && block.data?.title && (
                        <p className="text-sm text-text-secondary">{block.data.title}</p>
                      )}
                    </div>
                    <div className="flex gap-2 ml-4">
                      <button onClick={() => setEditingBlockId(block.id)} className="text-primary text-xs hover:underline">Edit</button>
                      <button onClick={() => deleteBlock(block.id)} className="text-error text-xs hover:underline">Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-text-muted text-center py-8">No blocks yet. Add a block to start building your page.</p>
          )}
        </div>
      </div>
    </div>
  );
}
