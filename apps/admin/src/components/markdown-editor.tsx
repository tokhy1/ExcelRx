"use client";

import { useState, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  rows?: number;
}

export function MarkdownEditor({ value, onChange, placeholder, label, rows = 12 }: MarkdownEditorProps) {
  const [preview, setPreview] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  const toolbarButtons = [
    { label: "B", title: "Bold", action: () => insertFormatting("**", "**", "bold text") },
    { label: "I", title: "Italic", action: () => insertFormatting("*", "*", "italic text") },
    { label: "H", title: "Heading", action: () => insertFormatting("\n## ", "\n", "Heading") },
    { label: "•", title: "Bullet List", action: () => insertFormatting("\n- ", "\n", "list item") },
    { label: "1.", title: "Numbered List", action: () => insertFormatting("\n1. ", "\n", "list item") },
    { label: "🔗", title: "Link", action: () => insertFormatting("[", "](https://example.com)", "link text") },
    { label: "🖼", title: "Image", action: () => insertFormatting("![", "](https://example.com/image.jpg)", "alt text") },
    { label: "`", title: "Code", action: () => insertFormatting("`", "`", "code") },
    { label: "```", title: "Code Block", action: () => insertFormatting("\n```\n", "\n```\n", "code block") },
    { label: ">", title: "Quote", action: () => insertFormatting("\n> ", "\n", "quote") },
    { label: "---", title: "Horizontal Rule", action: () => insertFormatting("\n---\n", "", "") },
  ];

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      {label && (
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200">
          <label className="text-xs text-ink-muted uppercase font-semibold">{label}</label>
        </div>
      )}

      <div className="flex items-center gap-1 px-3 py-2 bg-gray-50 border-b border-gray-200 flex-wrap">
        {toolbarButtons.map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={btn.action}
            title={btn.title}
            aria-label={btn.title}
            className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-100 transition-colors min-w-[28px]"
          >
            {btn.label}
          </button>
        ))}
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => setPreview(!preview)}
          className={`px-3 py-1 text-xs rounded transition-colors ${
            preview ? "bg-primary-brand text-surface-brand font-semibold" : "border border-gray-300 hover:bg-gray-100"
          }`}
        >
          {preview ? "Edit" : "Preview"}
        </button>
      </div>

      {preview ? (
        <div className="p-4 min-h-[200px] prose prose-sm max-w-none bg-white">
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
          placeholder={placeholder || "Write your content in Markdown format..."}
          rows={rows}
          className="w-full px-4 py-3 text-sm font-mono border-0 focus:outline-none focus:ring-2 focus:ring-accent-brand/20 resize-y bg-white"
        />
      )}

      <div className="px-4 py-2 bg-gray-50 border-t border-gray-200 text-xs text-ink-muted">
        Supports Markdown: **bold**, *italic*, ## headings, - lists, [links](url), ![images](url), `code`, &gt; quotes
      </div>
    </div>
  );
}
