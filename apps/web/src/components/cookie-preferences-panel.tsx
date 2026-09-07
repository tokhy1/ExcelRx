"use client";

import { useState, useEffect } from "react";
import { CheckCircle2, Sliders, ShieldCheck } from "lucide-react";
import { useConsent } from "@/providers/consent-provider";

export function CookiePreferencesPanel() {
  const { consent, isHydrated, savePreferences, acceptAll, rejectAll } = useConsent();
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (consent) {
      setAnalytics(consent.analytics);
      setMarketing(consent.marketing);
    }
  }, [consent]);

  if (!isHydrated) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm animate-pulse">
        <div className="h-6 w-48 bg-slate-200 rounded-md mb-4" />
        <div className="h-4 w-full bg-slate-100 rounded-md" />
      </div>
    );
  }

  const handleSave = () => {
    savePreferences({ analytics, marketing, status: "custom" });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 4000);
  };

  const handleAcceptAll = () => {
    acceptAll();
    setAnalytics(true);
    setMarketing(true);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 4000);
  };

  const handleRejectAll = () => {
    rejectAll();
    setAnalytics(false);
    setMarketing(false);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 4000);
  };

  const currentStatus = !consent
    ? "Undecided / Default"
    : consent.status === "accepted"
    ? "All Optional Cookies Accepted"
    : consent.status === "rejected"
    ? "Optional Cookies Rejected"
    : "Custom Preferences Configured";

  return (
    <div
      id="cookie-preferences"
      className="rounded-3xl border-2 border-accent-brand/40 bg-surface-light p-8 sm:p-10 shadow-sm space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-accent-brand/10 text-accent-brand">
            <Sliders className="size-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-ink-primary">Your Cookie Preferences</h2>
            <p className="text-xs text-ink-muted">
              Current Status: <span className="font-bold text-ink-primary">{currentStatus}</span>
            </p>
          </div>
        </div>

        {savedFeedback && (
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 rounded-full animate-fade-in">
            <CheckCircle2 className="size-4" />
            <span>Preferences saved successfully</span>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {/* Strictly Necessary */}
        <div className="p-4 rounded-2xl bg-surface-brand border border-slate-200 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-ink-primary">Strictly Necessary Cookies</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                Always Active
              </span>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Required for patient authentication (<code className="text-[11px] font-mono bg-slate-200/60 px-1 py-0.5 rounded">refresh_token</code>), CSRF security protection (<code className="text-[11px] font-mono bg-slate-200/60 px-1 py-0.5 rounded">csrf_token</code>), consent tracking (<code className="text-[11px] font-mono bg-slate-200/60 px-1 py-0.5 rounded">excelrx_consent</code>), and error monitoring (Sentry, PII-scrubbed).
            </p>
          </div>
          <input
            type="checkbox"
            checked
            disabled
            className="size-4 rounded accent-accent-brand cursor-not-allowed opacity-60 mt-1"
          />
        </div>

        {/* Analytics */}
        <label className="p-4 rounded-2xl bg-surface-brand border border-slate-200 flex items-start justify-between gap-4 cursor-pointer hover:border-slate-300 transition-colors">
          <div className="space-y-1 select-none">
            <h3 className="text-sm font-bold text-ink-primary">Analytics & Quality Measurement</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Enables aggregate, anonymized telemetry on site performance, page load speeds, and navigation reliability. No personal identifiable or health data is ever collected or tracked.
            </p>
          </div>
          <input
            type="checkbox"
            checked={analytics}
            onChange={(e) => setAnalytics(e.target.checked)}
            className="size-4 rounded accent-accent-brand cursor-pointer mt-1"
          />
        </label>

        {/* Marketing */}
        <label className="p-4 rounded-2xl bg-surface-brand border border-slate-200 flex items-start justify-between gap-4 cursor-pointer hover:border-slate-300 transition-colors">
          <div className="space-y-1 select-none">
            <h3 className="text-sm font-bold text-ink-primary">Marketing & Communication Preferences</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Allows us to measure general marketing effectiveness. We never use advertising pixels, cross-site trackers, or session recording tools on any medical consultation or prescription pages.
            </p>
          </div>
          <input
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="size-4 rounded accent-accent-brand cursor-pointer mt-1"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={handleRejectAll}
          className="rounded-full border-2 border-slate-200 bg-surface-light px-5 py-2 text-xs font-bold text-ink-primary hover:bg-slate-50 transition-colors"
        >
          Reject Optional Cookies
        </button>
        <button
          type="button"
          onClick={handleAcceptAll}
          className="rounded-full border-2 border-primary-brand/20 bg-surface-light px-5 py-2 text-xs font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-colors"
        >
          Accept All Cookies
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-colors shadow-xs"
        >
          Save My Preferences
        </button>
      </div>
    </div>
  );
}
