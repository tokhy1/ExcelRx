"use client";

import { useState, useEffect } from "react";
import { apiFetch, ApiError } from "@/lib/api-client";

interface Prefs {
  emailNotifications: boolean;
  smsNotifications: boolean;
  orderUpdates: boolean;
  consultationUpdates: boolean;
  marketingEmails: boolean;
}

const FIELDS: Array<{ key: keyof Prefs; label: string; description: string }> = [
  { key: "emailNotifications", label: "Email notifications", description: "Receive transactional emails (orders, consultations)." },
  { key: "smsNotifications", label: "SMS notifications", description: "Get text updates for important events." },
  { key: "orderUpdates", label: "Order updates", description: "Shipping and delivery status for your orders." },
  { key: "consultationUpdates", label: "Consultation updates", description: "Doctor review outcomes and requests for info." },
  { key: "marketingEmails", label: "Marketing emails", description: "Occasional offers and health content. Optional." },
];

export function NotificationPreferences() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<Prefs>("/users/me/notification-preferences")
      .then((data) => { if (active) setPrefs(data); })
      .catch(() => { if (active) setError("Could not load your notification preferences."); });
    return () => { active = false; };
  }, []);

  const toggle = (key: keyof Prefs) => {
    setPrefs((p) => (p ? { ...p, [key]: !p[key] } : p));
    setSuccess("");
  };

  const handleSave = async () => {
    if (!prefs) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await apiFetch("/users/me/notification-preferences", {
        method: "PATCH",
        body: JSON.stringify(prefs),
      });
      setSuccess("Preferences saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  if (!prefs) {
    return (
      <div className="bg-white rounded-2xl shadow-card p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-4">Notification Preferences</h2>
        <div className="flex items-center gap-3 py-2">
          <div className="w-5 h-5 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
          <span className="text-sm text-text-muted">Loading…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-card p-6">
      <h2 className="font-display text-lg font-bold text-text-primary mb-1">Notification Preferences</h2>
      <p className="text-sm text-text-secondary mb-4">Choose what we can contact you about. You can change this any time.</p>

      {success && (
        <div className="p-3 bg-success/10 border border-success/20 rounded-xl text-sm text-success mb-4">{success}</div>
      )}
      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>
      )}

      <div className="space-y-3">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex items-start justify-between gap-4 p-3 rounded-xl border border-gray-100 cursor-pointer hover:bg-surface-warm">
            <span>
              <span className="block text-sm font-medium text-text-primary">{f.label}</span>
              <span className="block text-xs text-text-muted">{f.description}</span>
            </span>
            <span className="relative inline-flex shrink-0 mt-0.5">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={prefs[f.key]}
                onChange={() => toggle(f.key)}
              />
              <span className="w-11 h-6 bg-gray-200 rounded-full peer-checked:bg-primary transition-colors" />
              <span className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
            </span>
          </label>
        ))}
      </div>

      <button onClick={handleSave} disabled={saving} className="btn-primary mt-5">
        {saving ? "Saving…" : "Save Preferences"}
      </button>
    </div>
  );
}
