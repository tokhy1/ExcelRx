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

interface BlockFormState {
  type: string;
  heading: string;
  subheading: string;
  cta: string;
  faqTitle: string;
  faqQuestions: string;
  features: string;
}

const emptyBlockForm = (): BlockFormState => ({
  type: "hero",
  heading: "",
  subheading: "",
  cta: "",
  faqTitle: "",
  faqQuestions: "",
  features: "",
});

export default function CmsPageEdit() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [page, setPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [blockForm, setBlockForm] = useState<BlockFormState>(emptyBlockForm());
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState("");

  const fetch = () => {
    apiFetch<Page>(`/admin/cms/pages/${params.id}`)
      .then(setPage)
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, [params.id]);

  useEffect(() => {
    if (page) {
      setTitle(page.title);
      setSlug(page.slug);
      setStatus(page.status);
    }
  }, [page]);

  async function saveField(key: string, value: any) {
    setMessage({ text: "", type: "success" });
    try {
      await apiFetch(`/admin/cms/pages/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ [key]: value }),
      });
      setMessage({ text: "Saved", type: "success" });
      fetch();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save", type: "error" });
    }
  }

  function buildBlockData() {
    const blockData: any = {};
    if (blockForm.type === "hero") {
      blockData.heading = blockForm.heading;
      blockData.subheading = blockForm.subheading;
      blockData.cta = blockForm.cta;
    } else if (blockForm.type === "faq") {
      blockData.title = blockForm.faqTitle || "FAQ";
      blockData.faqs = blockForm.faqQuestions ? blockForm.faqQuestions.split("\n\n").filter((q: string) => q.trim).map((q: string) => {
        const parts = q.split("\n");
        return { q: parts[0], a: parts.slice(1).join("\n") };
      }) : [];
    } else if (blockForm.type === "features") {
      blockData.features = blockForm.features ? blockForm.features.split("\n").filter((f: string) => f.trim).map((f: string) => ({ title: f.trim() })) : [];
    }
    return blockData;
  }

  async function addBlock() {
    if (!blockForm.heading && !blockForm.subheading && !blockForm.features && blockForm.type !== "faq") {
      setMessage({ text: "Please fill in required fields", type: "error" });
      return;
    }

    const blockData = buildBlockData();

    try {
      await apiFetch(`/admin/cms/pages/${params.id}/blocks`, {
        method: "POST",
        body: JSON.stringify({ type: blockForm.type, data: blockData }),
      });
      setShowBlockForm(false);
      setBlockForm(emptyBlockForm());
      setMessage({ text: "", type: "success" });
      fetch();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to add block", type: "error" });
    }
  }

  async function deleteBlock(blockId: string) {
    if (!confirm("Delete this block?")) return;
    await apiFetch(`/admin/cms/blocks/${blockId}`, { method: "DELETE" });
    fetch();
  }

  async function updateBlock(blockId: string) {
    const blockData = buildBlockData();

    try {
      await apiFetch(`/admin/cms/blocks/${blockId}`, {
        method: "PATCH",
        body: JSON.stringify({ data: blockData }),
      });
      setEditingBlockId(null);
      setBlockForm(emptyBlockForm());
      setMessage({ text: "Block updated", type: "success" });
      fetch();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update block", type: "error" });
    }
  }

  function startEditBlock(block: Block) {
    setEditingBlockId(block.id);
    setBlockForm({
      type: block.type,
      heading: block.data?.heading || "",
      subheading: block.data?.subheading || "",
      cta: block.data?.cta || "",
      faqTitle: block.data?.title || "",
      faqQuestions: block.data?.faqs ? block.data.faqs.map((f: any) => `${f.q}\n${f.a}`).join("\n\n") : "",
      features: block.data?.features ? block.data.features.map((f: any) => f.title).join("\n") : "",
    });
  }

  async function moveBlock(block: Block, direction: "up" | "down") {
    if (!page?.blocks) return;
    const sorted = [...page.blocks].sort((a, b) => a.orderIndex - b.orderIndex);
    const idx = sorted.findIndex((b) => b.id === block.id);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;

    const currentBlock = sorted[idx];
    const swapBlock = sorted[swapIdx];
    if (!currentBlock || !swapBlock) return;

    const currentOrder = currentBlock.orderIndex;
    const swapOrder = swapBlock.orderIndex;

    try {
      await apiFetch(`/admin/cms/blocks/${currentBlock.id}`, {
        method: "PATCH",
        body: JSON.stringify({ orderIndex: swapOrder }),
      });
      await apiFetch(`/admin/cms/blocks/${swapBlock.id}`, {
        method: "PATCH",
        body: JSON.stringify({ orderIndex: currentOrder }),
      });
      setMessage({ text: "Order updated", type: "success" });
      fetch();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to reorder", type: "error" });
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!page) return <div className="text-center py-12">Page not found</div>;

  return (
    <div>
      <Link href="/cms/pages" className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back to Pages</Link>
      <h2 className="text-2xl font-bold mb-6">Edit Page: {page.title}</h2>
      {message.text && <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error" : "bg-green-50 text-success"}`}>{message.text}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-card p-5 space-y-4">
          <h3 className="font-semibold border-b pb-2">Basic Info</h3>
          <div><label className="text-xs text-text-muted uppercase font-semibold">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={(e) => saveField("title", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm" />
          </div>
          <div><label className="text-xs text-text-muted uppercase font-semibold">Slug</label>
            <input value={slug} onChange={(e) => setSlug(e.target.value)} onBlur={(e) => saveField("slug", e.target.value)} className="w-full mt-1 px-3 py-2 border rounded-lg text-sm font-mono" />
          </div>
          <div><label className="text-xs text-text-muted uppercase font-semibold">Status</label>
            <select value={status} onChange={(e) => { setStatus(e.target.value); saveField("status", e.target.value); }} className="mt-1 px-3 py-2 border rounded-lg text-sm">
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
                setBlockForm(emptyBlockForm());
                setBlockForm((prev) => ({ ...prev, type: newType }));
              }} className="w-full px-3 py-2 border rounded-lg text-sm">
                <option value="hero">Hero Section</option>
                <option value="features">Features Grid</option>
                <option value="faq">FAQ Section</option>
              </select>

              {blockForm.type === "hero" && (
                <>
                  <input placeholder="Heading *" value={blockForm.heading} onChange={(e) => setBlockForm({ ...blockForm, heading: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  <input placeholder="Subheading" value={blockForm.subheading} onChange={(e) => setBlockForm({ ...blockForm, subheading: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  <input placeholder="CTA Button Text" value={blockForm.cta} onChange={(e) => setBlockForm({ ...blockForm, cta: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                </>
              )}

              {blockForm.type === "features" && (
                <textarea placeholder="Features (one per line)" value={blockForm.features} onChange={(e) => setBlockForm({ ...blockForm, features: e.target.value })} rows={6} className="w-full px-3 py-2 border rounded-lg text-sm font-mono text-xs" />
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
              {[...page.blocks].sort((a, b) => a.orderIndex - b.orderIndex).map((block, idx, arr) => (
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
                      {block.type === "features" && block.data?.features && (
                        <p className="text-sm text-text-secondary">{block.data.features.length} feature(s)</p>
                      )}
                      {block.type === "faq" && block.data?.title && (
                        <p className="text-sm text-text-secondary">{block.data.title}</p>
                      )}
                    </div>
                    <div className="flex gap-2 ml-4">
                      {idx > 0 && <button onClick={() => moveBlock(block, "up")} className="text-text-muted text-xs hover:underline">Move Up</button>}
                      {idx < arr.length - 1 && <button onClick={() => moveBlock(block, "down")} className="text-text-muted text-xs hover:underline">Move Down</button>}
                      <button onClick={() => startEditBlock(block)} className="text-primary text-xs hover:underline">Edit</button>
                      <button onClick={() => deleteBlock(block.id)} className="text-error text-xs hover:underline">Delete</button>
                    </div>
                  </div>
                  
                  {editingBlockId === block.id && (
                    <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
                      <h5 className="font-medium text-sm">Edit Block</h5>
                      
                      {blockForm.type === "hero" && (
                        <>
                          <input placeholder="Heading *" value={blockForm.heading} onChange={(e) => setBlockForm({ ...blockForm, heading: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                          <input placeholder="Subheading" value={blockForm.subheading} onChange={(e) => setBlockForm({ ...blockForm, subheading: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                          <input placeholder="CTA Button Text" value={blockForm.cta} onChange={(e) => setBlockForm({ ...blockForm, cta: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                        </>
                      )}

                      {blockForm.type === "features" && (
                        <textarea placeholder="Features (one per line)" value={blockForm.features} onChange={(e) => setBlockForm({ ...blockForm, features: e.target.value })} rows={6} className="w-full px-3 py-2 border rounded-lg text-sm font-mono text-xs" />
                      )}

                      {blockForm.type === "faq" && (
                        <>
                          <input placeholder="Section Title" value={blockForm.faqTitle} onChange={(e) => setBlockForm({ ...blockForm, faqTitle: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
                          <textarea placeholder="Q&A pairs (one per line, Q and A on separate lines)" value={blockForm.faqQuestions} onChange={(e) => setBlockForm({ ...blockForm, faqQuestions: e.target.value })} rows={6} className="w-full px-3 py-2 border rounded-lg text-sm font-mono text-xs" />
                        </>
                      )}

                      <div className="flex gap-2">
                        <button onClick={() => updateBlock(block.id)} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light">Update Block</button>
                        <button onClick={() => { setEditingBlockId(null); setBlockForm(emptyBlockForm()); }} className="px-4 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300">Cancel</button>
                      </div>
                    </div>
                  )}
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
