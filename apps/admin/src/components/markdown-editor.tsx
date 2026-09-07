"use client";

import { useState, useRef, ChangeEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { apiFetch } from "@/lib/api-client";
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  Link as LinkIcon,
  Image as ImageIcon,
  Code,
  Quote,
  Minus,
  Upload,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  rows?: number;
  uploadEndpoint?: string;
  uploadFolder?: string;
}

export function MarkdownEditor({
  value,
  onChange,
  placeholder,
  label,
  rows = 12,
  uploadEndpoint = "/admin/upload/media",
  uploadFolder = "blogs",
}: MarkdownEditorProps) {
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const insertFormatting = (before: string, after: string, defaultText: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end) || defaultText;
    const newText = value.substring(0, start) + before + selectedText + after + value.substring(end);
    onChange(newText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selectedText.length);
    }, 0);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0]!;
    setUploadError(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", uploadFolder);

      const res = await apiFetch<{ url: string; key?: string }>(uploadEndpoint, {
        method: "POST",
        body: formData,
      });

      if (res?.url) {
        const alt = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
        insertFormatting(`\n![${alt}](`, `${res.url})\n`, "");
      }
    } catch (err: unknown) {
      setUploadError((err as Error).message || "Failed to upload image.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const toolbarButtons = [
    { label: <Bold className="size-3.5" />, title: "Bold", action: () => insertFormatting("**", "**", "bold text") },
    { label: <Italic className="size-3.5" />, title: "Italic", action: () => insertFormatting("*", "*", "italic text") },
    { label: <Heading2 className="size-3.5" />, title: "Heading", action: () => insertFormatting("\n## ", "\n", "Heading") },
    { label: <List className="size-3.5" />, title: "Bullet List", action: () => insertFormatting("\n- ", "\n", "list item") },
    { label: <ListOrdered className="size-3.5" />, title: "Numbered List", action: () => insertFormatting("\n1. ", "\n", "list item") },
    { label: <LinkIcon className="size-3.5" />, title: "Link", action: () => insertFormatting("[", "](https://example.com)", "link text") },
    { label: <ImageIcon className="size-3.5" />, title: "Image URL", action: () => insertFormatting("![", "](https://example.com/image.jpg)", "alt text") },
    { label: <Code className="size-3.5" />, title: "Code", action: () => insertFormatting("`", "`", "code") },
    { label: <Quote className="size-3.5" />, title: "Quote", action: () => insertFormatting("\n> ", "\n", "quote") },
    { label: <Minus className="size-3.5" />, title: "Divider", action: () => insertFormatting("\n---\n", "", "") },
  ];

  return (
    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-surface-light shadow-xs">
      {label && (
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
          <label className="text-xs text-ink-muted uppercase font-bold tracking-wider">{label}</label>
        </div>
      )}

      {/* Hidden file input for uploading */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        onChange={handleImageUpload}
        className="hidden"
      />

      <div className="flex items-center gap-1 p-2 bg-slate-50 border-b border-slate-200 flex-wrap">
        {toolbarButtons.map((btn, idx) => (
          <button
            key={idx}
            type="button"
            onClick={btn.action}
            title={btn.title}
            aria-label={btn.title}
            className="p-1.5 text-xs text-ink-muted hover:text-ink-primary hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            {btn.label}
          </button>
        ))}

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Media Upload Button */}
        <button
          type="button"
          onClick={() => !uploading && fileInputRef.current?.click()}
          disabled={uploading}
          title="Upload image into article"
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-accent-brand hover:bg-accent-brand/10 rounded-lg transition-colors disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Upload className="size-3.5" />
          )}
          <span>{uploading ? "Uploading..." : "Upload Image"}</span>
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={() => setPreview(!preview)}
          className={`px-3 py-1 text-xs font-bold rounded-xl transition-all ${
            preview
              ? "bg-primary-brand text-surface-brand shadow-xs"
              : "border border-slate-200 bg-surface-light text-ink-primary hover:bg-slate-100"
          }`}
        >
          {preview ? "Edit Mode" : "Preview Markdown"}
        </button>
      </div>

      {uploadError && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="size-3.5 shrink-0" />
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="ml-auto text-rose-500 hover:text-rose-800 text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {preview ? (
        <div className="p-5 min-h-[220px] prose prose-sm max-w-none bg-surface-light text-ink-primary">
          {value ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown>
          ) : (
            <p className="text-ink-muted italic">Nothing to preview</p>
          )}
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder || "Write your clinical content in Markdown format..."}
          rows={rows}
          className="w-full px-4 py-3 text-xs sm:text-sm font-mono border-0 focus:outline-none focus:ring-2 focus:ring-accent-brand/20 resize-y bg-surface-light text-ink-primary"
        />
      )}

      <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-ink-muted flex items-center justify-between">
        <span>Supports Markdown: **bold**, *italic*, ## headings, - lists, `code`, &gt; quotes</span>
        <span className="font-mono">{value ? `${value.length} chars` : "0 chars"}</span>
      </div>
    </div>
  );
}

