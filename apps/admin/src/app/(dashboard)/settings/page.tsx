"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";

interface Setting {
  id: string;
  key: string;
  value: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_SETTINGS = [
  { key: "vat_rate_prescription", label: "VAT Rate (Prescription)", description: "VAT rate for prescription items (0 for zero-rated)", type: "number", default: "0" },
  { key: "vat_rate_otc", label: "VAT Rate (OTC)", description: "VAT rate for over-the-counter items", type: "number", default: "20" },
  { key: "free_shipping_threshold", label: "Free Shipping Threshold (£)", description: "Minimum order amount for free shipping", type: "number", default: "40" },
  { key: "shipping_fee", label: "Shipping Fee (£)", description: "Standard shipping fee when below threshold", type: "number", default: "4.99" },
  { key: "minimum_payment_amount", label: "Minimum Payment (£)", description: "Minimum payment amount for Stripe", type: "number", default: "0.30" },
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const loadData = () => {
    setLoading(true);
    apiFetch<Setting[]>("/admin/settings")
      .then((data) => {
        setSettings(data);
        const values: Record<string, string> = {};
        for (const s of data) {
          try {
            values[s.key] = JSON.parse(s.value || "null") ?? "";
          } catch {
            values[s.key] = s.value || "";
          }
        }
        // Fill defaults for missing settings
        for (const def of DEFAULT_SETTINGS) {
          if (!(def.key in values)) {
            values[def.key] = def.default;
          }
        }
        setEditValues(values);
      })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load settings", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  async function saveSetting(key: string) {
    setSaving(key);
    try {
      await apiFetch(`/admin/settings/${key}`, {
        method: "PATCH",
        body: JSON.stringify({ value: editValues[key] }),
      });
      setMessage({ text: `Setting "${key}" updated`, type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save", type: "error" });
    } finally {
      setSaving(null);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Settings</h2>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
          <button onClick={() => setMessage({ text: "", type: "success" })} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="space-y-4">
        {DEFAULT_SETTINGS.map((def) => {
          const currentValue = editValues[def.key] ?? def.default;
          const savedSetting = settings.find((s) => s.key === def.key);
          const savedValue = savedSetting ? (JSON.parse(savedSetting.value || "null") ?? def.default) : def.default;
          const hasChanged = String(currentValue) !== String(savedValue);

          return (
            <div key={def.key} className="bg-white rounded-xl shadow-card p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label htmlFor={`setting-${def.key}`} className="text-sm font-semibold text-text-primary block mb-1">{def.label}</label>
                  <p className="text-xs text-text-muted mb-3">{def.description}</p>
                  <div className="flex items-center gap-3">
                    <input
                      id={`setting-${def.key}`}
                      type={def.type}
                      step={def.type === "number" ? "0.01" : undefined}
                      value={currentValue}
                      onChange={(e) => setEditValues({ ...editValues, [def.key]: e.target.value })}
                      className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-48 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <button
                      onClick={() => saveSetting(def.key)}
                      disabled={!hasChanged || saving === def.key}
                      className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
                    >
                      {saving === def.key ? "Saving..." : "Save"}
                    </button>
                  </div>
                </div>
                {savedSetting && (
                  <div className="text-right">
                    <p className="text-xs text-text-muted">Last updated</p>
                    <p className="text-xs text-text-muted">{new Date(savedSetting.updatedAt).toLocaleString("en-GB")}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
