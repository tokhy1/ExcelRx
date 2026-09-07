"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { readConsent, saveConsent, subscribeConsent, CookieConsentState } from "@/lib/consent";

export function CookieConsent() {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  // Sync state from current stored consent
  const syncStateFromConsent = useCallback((stored: CookieConsentState | null) => {
    if (!stored) {
      setIsOpen(true);
      setAnalytics(false);
      setMarketing(false);
    } else {
      setIsOpen(false);
      setAnalytics(stored.analytics);
      setMarketing(stored.marketing);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const stored = readConsent();
    syncStateFromConsent(stored);

    // Subscribe to external consent changes (e.g. from policy page or other tabs)
    const unsubscribe = subscribeConsent((next) => {
      syncStateFromConsent(next);
    });

    // Listen for custom event to open preferences modal/banner on demand
    const handleOpenEvent = () => {
      const current = readConsent();
      if (current) {
        setAnalytics(current.analytics);
        setMarketing(current.marketing);
      }
      setShowManage(true);
      setIsOpen(true);
    };

    window.addEventListener("excelrx:open-consent", handleOpenEvent);

    return () => {
      unsubscribe();
      window.removeEventListener("excelrx:open-consent", handleOpenEvent);
    };
  }, [syncStateFromConsent]);

  // Prevent pre-hydration flash and SSR mismatch
  if (!mounted || !isOpen) {
    return null;
  }

  const handleAcceptAll = () => {
    saveConsent({ analytics: true, marketing: true, status: "accepted" });
    setIsOpen(false);
    setShowManage(false);
  };

  const handleRejectAll = () => {
    saveConsent({ analytics: false, marketing: false, status: "rejected" });
    setIsOpen(false);
    setShowManage(false);
  };

  const handleSavePreferences = () => {
    saveConsent({ analytics, marketing, status: "custom" });
    setIsOpen(false);
    setShowManage(false);
  };

  return (
    <div
      role="region"
      aria-label="Cookie consent banner"
      className="fixed inset-x-0 bottom-0 z-50 p-4 sm:p-6 bg-surface-light border-t border-slate-200 shadow-2xl animate-fade-in"
    >
      <div className="mx-auto max-w-7xl flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-3xl space-y-3">
          <p className="text-sm text-ink-secondary leading-relaxed">
            We use strictly necessary cookies to keep your medical consultations secure and authenticate your session. We also use optional performance cookies to measure site quality. Read our{" "}
            <Link
              href="/cookie-policy"
              className="font-bold text-ink-primary underline hover:text-accent-brand"
            >
              Cookie Policy
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy-policy"
              className="font-bold text-ink-primary underline hover:text-accent-brand"
            >
              Privacy Notice
            </Link>
            .
          </p>

          {showManage && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-surface-brand rounded-2xl border border-slate-200 animate-fade-in">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-ink-primary select-none opacity-80">
                <input
                  type="checkbox"
                  checked
                  disabled
                  className="rounded accent-accent-brand size-4 cursor-not-allowed"
                />
                <span>Strictly Necessary (Always Active)</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-ink-primary select-none cursor-pointer hover:text-accent-brand transition-colors">
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="rounded accent-accent-brand size-4 cursor-pointer"
                />
                <span>Analytics & Performance</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-ink-primary select-none cursor-pointer hover:text-accent-brand transition-colors">
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="rounded accent-accent-brand size-4 cursor-pointer"
                />
                <span>Marketing & Communications</span>
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!showManage ? (
            <button
              type="button"
              onClick={() => setShowManage(true)}
              className="text-xs font-bold text-ink-muted hover:text-ink-primary underline px-2 py-1 transition-colors"
            >
              Manage Preferences
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSavePreferences}
              className="rounded-full border-2 border-accent-brand bg-accent-brand/15 px-5 py-2 text-sm font-bold text-ink-primary hover:bg-accent-brand hover:text-ink-primary transition-colors shadow-2xs"
            >
              Save Preferences
            </button>
          )}

          <button
            type="button"
            onClick={handleRejectAll}
            className="rounded-full border-2 border-slate-200 bg-surface-light px-5 py-2 text-sm font-bold text-ink-primary transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            Reject all
          </button>

          <button
            type="button"
            onClick={handleAcceptAll}
            className="rounded-full bg-primary-brand px-5 py-2 text-sm font-bold text-surface-brand transition-colors hover:bg-accent-brand hover:text-ink-primary shadow-xs"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}

export default CookieConsent;
