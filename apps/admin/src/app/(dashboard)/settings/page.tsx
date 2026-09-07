"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import {
  Settings,
  DollarSign,
  Truck,
  Percent,
  CheckCircle2,
  AlertCircle,
  Save,
  Sliders,
} from "lucide-react";

interface Setting {
  id: string;
  key: string;
  value: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_SETTINGS = [
  {
    key: "vat_rate_prescription",
    label: "VAT Rate (Prescription POM)",
    description: "HMRC standard VAT rate for prescription medications (0% zero-rated for UK pharmacies)",
    type: "number",
    default: "0",
    icon: Percent,
  },
  {
    key: "vat_rate_otc",
    label: "VAT Rate (Over-the-Counter OTC)",
    description: "Standard VAT percentage applied to non-prescription wellness & OTC treatments",
    type: "number",
    default: "20",
    icon: Percent,
  },
  {
    key: "free_shipping_threshold",
    label: "Free Royal Mail Shipping Threshold (£)",
    description: "Cart subtotal threshold required to waive customer courier delivery fees",
    type: "number",
    default: "40",
    icon: Truck,
  },
  {
    key: "shipping_fee",
    label: "Standard Courier Shipping Fee (£)",
    description: "Flat delivery fee charged when order total is below the free shipping threshold",
    type: "number",
    default: "4.99",
    icon: Truck,
  },
  {
    key: "minimum_payment_amount",
    label: "Minimum Stripe Transaction (£)",
    description: "Minimum charge threshold for Stripe Payment Intents",
    type: "number",
    default: "0.30",
    icon: DollarSign,
  },
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });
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
        for (const def of DEFAULT_SETTINGS) {
          if (!(def.key in values)) {
            values[def.key] = def.default;
          }
        }
        setEditValues(values);
      })
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load settings", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  async function saveSetting(key: string) {
    setSaving(key);
    try {
      await apiFetch(`/admin/settings/${key}`, {
        method: "PATCH",
        body: JSON.stringify({ value: editValues[key] }),
      });
      setMessage({ text: `Setting "${key}" successfully saved`, type: "success" });
      loadData();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to save", type: "error" });
    } finally {
      setSaving(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-80">
        <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
      </div>
    );
  }

  return (
    <AuthGuard requiredRoles={["SuperAdmin"]}>
      <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            System Configuration
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Store operational parameters, VAT taxation rules, and delivery thresholds
          </p>
        </div>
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

      {/* Settings Cards */}
      <div className="space-y-4">
        {DEFAULT_SETTINGS.map((def) => {
          const currentValue = editValues[def.key] ?? def.default;
          const savedSetting = settings.find((s) => s.key === def.key);
          let savedValue = def.default;
          if (savedSetting?.value) {
            try {
              savedValue = JSON.parse(savedSetting.value) ?? def.default;
            } catch {
              savedValue = savedSetting.value;
            }
          }
          const hasChanged = String(currentValue) !== String(savedValue);
          const Icon = def.icon;

          return (
            <div
              key={def.key}
              className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-7 shadow-xs hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4 flex-1">
                <div className="flex size-10 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand shrink-0">
                  <Icon className="size-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-ink-primary">{def.label}</h3>
                  <p className="text-xs text-ink-muted mt-0.5">{def.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center">
                <input
                  type={def.type}
                  value={currentValue}
                  onChange={(e) =>
                    setEditValues({ ...editValues, [def.key]: e.target.value })
                  }
                  className="w-32 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none text-right"
                />

                <button
                  type="button"
                  onClick={() => saveSetting(def.key)}
                  disabled={saving === def.key || !hasChanged}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    hasChanged
                      ? "bg-primary-brand text-surface-brand hover:bg-accent-brand hover:text-ink-primary shadow-xs"
                      : "bg-slate-100 text-ink-muted cursor-not-allowed opacity-60"
                  }`}
                >
                  <Save className="size-3.5" />
                  <span>{saving === def.key ? "Saving..." : "Save"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </AuthGuard>
  );
}
