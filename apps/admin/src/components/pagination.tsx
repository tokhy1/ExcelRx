"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, limit, total, onPageChange }: PaginationProps) {
  if (total <= limit) return null;

  const totalPages = Math.ceil(total / limit);
  const start = page * limit + 1;
  const end = Math.min((page + 1) * limit, total);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPageChange(page - 1)}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-surface-light text-ink-primary text-xs font-bold hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-all"
      >
        <ChevronLeft className="size-3.5" />
        <span>Prev</span>
      </button>

      <div className="px-3 py-1 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold">
        {page + 1} / {totalPages}
      </div>

      <button
        type="button"
        disabled={page + 1 >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-surface-light text-ink-primary text-xs font-bold hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-all"
      >
        <span>Next</span>
        <ChevronRight className="size-3.5" />
      </button>
    </div>
  );
}
