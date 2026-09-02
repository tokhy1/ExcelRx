"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Flag,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";

interface FlagItem {
  id: string;
  key: string;
  enabled: boolean;
  description: string | null;
}

export default function FeatureFlagsPage() {
  const [flags, setFlags] = useState<FlagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
  const [showCreate, setShowCreate] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newEnabled, setNewEnabled] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    variant: "danger" | "warning" | "primary";
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: "",
    message: "",
    variant: "danger",
    confirmLabel: "Delete",
    onConfirm: () => {},
  });

  const loadData = () => {
    setLoading(true);
    apiFetch<FlagItem[]>("/admin/feature-flags")
      .then(setFlags)
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  async function toggle(id: string, enabled: boolean) {
    try {
      await apiFetch(`/admin/feature-flags/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      setMessage({
        text: `Feature flag successfully ${enabled ? "enabled" : "disabled"}`,
        type: "success",
      });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update", type: "error" });
    }
  }

  async function createFlag() {
    if (!newKey.trim()) {
      setMessage({ text: "Flag key identifier is required", type: "error" });
      return;
    }
    try {
      await apiFetch("/admin/feature-flags", {
        method: "POST",
        body: JSON.stringify({
          key: newKey.trim(),
          description: newDescription.trim() || null,
          enabled: newEnabled,
        }),
      });
      setMessage({ text: "Feature flag created successfully", type: "success" });
      setNewKey("");
      setNewDescription("");
      setNewEnabled(false);
      setShowCreate(false);
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to create", type: "error" });
    }
  }

  function confirmDelete(id: string, key: string) {
    setConfirmDialog({
      open: true,
      title: "Delete Feature Flag",
      message: `Are you sure you want to permanently delete flag "${key}"? Any conditional app logic depending on it will revert to defaults.`,
      variant: "danger",
      confirmLabel: "Delete Flag",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/feature-flags/${id}`, { method: "DELETE" });
          setMessage({ text: "Feature flag deleted", type: "success" });
          loadData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to delete", type: "error" });
        }
      },
    });
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            Feature Flags & Experiments
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Dynamic runtime switches, beta feature gating, and release toggles
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs"
        >
          {showCreate ? "Cancel" : <><Plus className="size-4" /> Add Feature Flag</>}
        </button>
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

      {/* Create Flag Drawer */}
      {showCreate && (
        <div className="rounded-3xl border border-accent-brand/30 bg-surface-brand p-6 sm:p-8 shadow-md space-y-4 animate-slide-up max-w-2xl">
          <h3 className="text-base font-extrabold text-ink-primary">Register New Feature Flag</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Flag Key Identifier *
              </label>
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="e.g. enable_fast_track_dispensing"
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-mono text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Description
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Summary of feature scope and impact..."
                className="w-full p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs font-medium text-ink-primary focus:border-accent-brand focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="init-enabled"
                checked={newEnabled}
                onChange={(e) => setNewEnabled(e.target.checked)}
                className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
              />
              <label
                htmlFor="init-enabled"
                className="text-xs font-bold text-ink-primary cursor-pointer"
              >
                Enable immediately upon creation (Active ON)
              </label>
            </div>

            <div className="pt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={createFlag}
                className="px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary"
              >
                Create Flag
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="py-3.5 px-3">Flag Key</th>
                <th className="py-3.5 px-3">Description</th>
                <th className="py-3.5 px-3 text-center">Live Status</th>
                <th className="py-3.5 px-3 text-right">Switch / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-16 text-center">
                    <div className="size-8 rounded-full border-2 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                  </td>
                </tr>
              ) : flags.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-16 text-center text-xs text-ink-muted">
                    No feature flags configured.
                  </td>
                </tr>
              ) : (
                flags.map((f) => (
                  <tr key={f.id} className="group hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3 font-mono font-bold text-xs text-ink-primary">
                      <div className="flex items-center gap-2">
                        <Flag className="size-4 text-accent-brand shrink-0" />
                        <span>{f.key}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-secondary">
                      {f.description || <span className="text-ink-muted italic">—</span>}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          f.enabled
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {f.enabled ? "ACTIVE (ON)" : "INACTIVE (OFF)"}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => toggle(f.id, !f.enabled)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            f.enabled ? "bg-accent-brand" : "bg-slate-200"
                          }`}
                          title={f.enabled ? "Click to Disable" : "Click to Enable"}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              f.enabled ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmDelete(f.id, f.key)}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </AuthGuard>
  );
}
