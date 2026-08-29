"use client";

import { useCallback, useEffect, useRef } from "react";
import { AlertTriangle, Info, AlertOctagon } from "lucide-react";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "primary";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "primary",
  loading = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onCancel();
    },
    [onCancel, loading],
  );

  useEffect(() => {
    if (open) {
      document.addEventListener("keydown", handleKeyDown);
      return () => document.removeEventListener("keydown", handleKeyDown);
    }
  }, [open, handleKeyDown]);

  if (!open) return null;

  const btnColor =
    variant === "danger"
      ? "bg-rose-600 hover:bg-rose-700 text-white"
      : variant === "warning"
      ? "bg-amber-500 hover:bg-amber-600 text-white"
      : "bg-primary-brand hover:bg-accent-brand hover:text-ink-primary text-surface-brand";

  const Icon =
    variant === "danger"
      ? AlertOctagon
      : variant === "warning"
      ? AlertTriangle
      : Info;

  const iconBg =
    variant === "danger"
      ? "bg-rose-50 text-rose-600"
      : variant === "warning"
      ? "bg-amber-50 text-amber-600"
      : "bg-surface-brand text-accent-brand";

  return (
    <div
      ref={overlayRef}
      onClick={(e) => {
        if (e.target === overlayRef.current && !loading) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/50 backdrop-blur-xs p-4 animate-fade-in"
    >
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4 animate-slide-up">
        <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
          <div className={`flex size-10 items-center justify-center rounded-2xl ${iconBg}`}>
            <Icon className="size-5" />
          </div>
          <h3 className="text-base font-extrabold text-ink-primary">{title}</h3>
        </div>

        <p role="alert" className="text-xs text-ink-secondary leading-relaxed">
          {message}
        </p>

        {children && <div className="pt-2">{children}</div>}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-xs font-bold text-ink-secondary bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-50 transition-all cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-xs font-bold rounded-xl disabled:opacity-50 transition-all shadow-xs cursor-pointer ${btnColor}`}
          >
            {loading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
