"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface Flag {
  id: string; key: string; enabled: boolean; description: string | null;
}

export default function FeatureFlagsPage() {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [showCreate, setShowCreate] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newEnabled, setNewEnabled] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; title: string; message: string; variant: "danger" | "warning" | "primary";
    confirmLabel: string; onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "danger", confirmLabel: "Delete", onConfirm: () => {} });

  const loadData = () => {
    apiFetch<Flag[]>("/admin/feature-flags")
      .then(setFlags)
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  async function toggle(id: string, enabled: boolean) {
    try {
      await apiFetch(`/admin/feature-flags/${id}`, { method: "PATCH", body: JSON.stringify({ enabled }) });
      setMessage({ text: `Flag ${enabled ? "enabled" : "disabled"}`, type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update", type: "error" });
    }
  }

  async function createFlag() {
    if (!newKey.trim()) {
      setMessage({ text: "Key is required", type: "error" });
      return;
    }
    try {
      await apiFetch("/admin/feature-flags", { method: "POST", body: JSON.stringify({ key: newKey.trim(), description: newDescription.trim() || null, enabled: newEnabled }) });
      setMessage({ text: "Flag created", type: "success" });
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
      message: `Are you sure you want to delete "${key}"? This action cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await apiFetch(`/admin/feature-flags/${id}`, { method: "DELETE" });
          setMessage({ text: "Flag deleted", type: "success" });
          loadData();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to delete", type: "error" });
        }
      },
    });
  }

  return (
    <div>
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Feature Flags</h2>
        <button onClick={() => setShowCreate(true)} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:opacity-90">New Flag</button>
      </div>

      {showCreate && (
        <div className="bg-white rounded-xl shadow-card p-5 mb-6">
          <h3 className="text-lg font-semibold mb-4">Create Feature Flag</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1">Key</label>
              <input type="text" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="e.g. enable_new_checkout" className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <input type="text" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder="Optional description" className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" checked={newEnabled} onChange={(e) => setNewEnabled(e.target.checked)} id="new-enabled" className="h-4 w-4" />
              <label htmlFor="new-enabled" className="text-sm">Enabled</label>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={createFlag} className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:opacity-90">Create</button>
              <button onClick={() => { setShowCreate(false); setNewKey(""); setNewDescription(""); setNewEnabled(false); }} className="px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-text-muted text-xs uppercase">
            <tr>
              <th className="text-left px-5 py-3">Key</th>
              <th className="text-left px-5 py-3">Description</th>
              <th className="text-center px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={4} className="px-5 py-8 text-center text-text-muted">Loading...</td></tr> :
             flags.length === 0 ? <tr><td colSpan={4} className="px-5 py-8 text-center text-text-muted">No feature flags configured</td></tr> :
             flags.map((f) => (
              <tr key={f.id}>
                <td className="px-5 py-3 font-mono text-xs font-medium">{f.key}</td>
                <td className="px-5 py-3 text-text-secondary text-sm">{f.description || "—"}</td>
                <td className="px-5 py-3 text-center"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${f.enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>{f.enabled ? "ON" : "OFF"}</span></td>
                <td className="px-5 py-3 text-right space-x-2">
                  <button
                    onClick={() => toggle(f.id, !f.enabled)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${f.enabled ? "bg-primary" : "bg-gray-300"}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${f.enabled ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                  <button onClick={() => confirmDelete(f.id, f.key)} className="text-error text-xs hover:underline font-medium">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
