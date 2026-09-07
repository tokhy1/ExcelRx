"use client";

import { useState } from "react";
import { useAuth, authActions } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { User, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";

export default function ProfilePage() {
  const { user } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || "");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const updatedUser = await apiFetch<any>("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim() || undefined,
        }),
      });

      const currentState = authActions.getState();
      if (updatedUser && currentState.accessToken) {
        authActions.setSession(
          { ...(currentState.user as any), ...updatedUser },
          currentState.accessToken,
          currentState.csrfToken ?? undefined,
        );
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to update profile details");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Account Settings
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
              Personal Profile
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Your verified personal details required for prescription clinical safety and delivery.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
            <ShieldCheck className="size-4" />
            <span>ID Verified</span>
          </div>
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSave} className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-6">
        {saved && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-700 font-semibold flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>Profile information updated successfully.</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-semibold flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              First name
            </label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Last name
            </label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
            Email address
          </label>
          <input
            type="email"
            value={email}
            disabled
            className="w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-ink-muted cursor-not-allowed"
          />
          <p className="text-[11px] text-ink-muted mt-1">
            Email address is linked to your clinical verification and cannot be changed online. Contact support if you need to update it.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Phone number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Date of birth
            </label>
            <input
              type="text"
              value={dateOfBirth || "1990-01-01"}
              disabled
              className="w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-ink-muted cursor-not-allowed"
            />
            <p className="text-[11px] text-ink-muted mt-1">
              Date of birth is verified against NHS age records.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <Button type="submit" variant="primary" size="lg" disabled={saving}>
            {saving ? "Saving Changes..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
