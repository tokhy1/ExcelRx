"use client";

import { useState, useEffect } from "react";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { Bell, CheckCircle2, AlertCircle } from "lucide-react";

interface Prefs {
  emailNotifications: boolean;
  smsNotifications: boolean;
  orderUpdates: boolean;
  consultationUpdates: boolean;
  marketingEmails: boolean;
}

const FIELDS: Array<{ key: keyof Prefs; label: string; description: string }> = [
  {
    key: "emailNotifications",
    label: "Email Notifications",
    description: "Receive transactional emails, consultation updates, and clinical receipts.",
  },
  {
    key: "smsNotifications",
    label: "SMS Text Alerts",
    description: "Get text messages when your prescription is approved and dispatched by our dispensary.",
  },
  {
    key: "orderUpdates",
    label: "Order & Shipping Updates",
    description: "Real-time tracking links from Royal Mail and DPD.",
  },
  {
    key: "consultationUpdates",
    label: "Doctor Clinical Messages",
    description: "Important doctor follow-ups, questionnaire questions, and clinical reviews.",
  },
  {
    key: "marketingEmails",
    label: "Health Advice & Seasonal Guidance",
    description: "Occasional clinical wellness newsletters. Strictly optional.",
  },
];

export default function NotificationsPage() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<Prefs>("/users/me/notification-preferences")
      .then((data) => {
        if (active) setPrefs(data);
      })
      .catch(() => {
        if (active)
          setPrefs({
            emailNotifications: true,
            smsNotifications: true,
            orderUpdates: true,
            consultationUpdates: true,
            marketingEmails: false,
          });
      });
    return () => {
      active = false;
    };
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
      setSuccess("Your notification preferences have been saved.");
      setTimeout(() => setSuccess(""), 4000);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
          Communication Preferences
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
          Notification Settings
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Control how and when our pharmacy and clinical prescribers reach out to you.
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-6">
        {success && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-700 font-semibold flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!prefs ? (
          <p className="text-xs text-ink-muted">Loading preferences...</p>
        ) : (
          <div className="space-y-4">
            {FIELDS.map((f) => (
              <label
                key={f.key}
                className="flex items-start justify-between gap-4 p-5 rounded-2xl border border-slate-200 bg-surface-brand hover:border-slate-300 transition-all cursor-pointer"
              >
                <div>
                  <span className="block text-sm font-extrabold text-ink-primary">{f.label}</span>
                  <span className="block text-xs text-ink-secondary mt-0.5">{f.description}</span>
                </div>
                <div className="relative inline-flex shrink-0 mt-0.5">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={prefs[f.key]}
                    onChange={() => toggle(f.key)}
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-checked:bg-accent-brand rounded-full transition-colors" />
                  <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow-xs transition-transform peer-checked:translate-x-5" />
                </div>
              </label>
            ))}
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <Button type="button" variant="primary" size="lg" disabled={saving} onClick={handleSave}>
            {saving ? "Saving Preferences..." : "Save Preferences"}
          </Button>
        </div>
      </div>
    </div>
  );
}
