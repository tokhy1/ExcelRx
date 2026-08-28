"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@excelrx/ui";

const CONSENT_KEY = "excelrx_cookie_consent";

type Consent = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  ts: string;
};

function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    if (raw === "accepted") return { necessary: true, analytics: true, marketing: true, ts: new Date().toISOString() };
    if (raw === "declined" || raw === "rejected") return { necessary: true, analytics: false, marketing: false, ts: new Date().toISOString() };
    const parsed = JSON.parse(raw);
    return { necessary: true, analytics: !!parsed.analytics, marketing: !!parsed.marketing, ts: parsed.ts ?? new Date().toISOString() };
  } catch {
    return null;
  }
}

export function CookieConsent() {
  const [bannerOpen, setBannerOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const existing = readConsent();
    if (!existing) {
      setBannerOpen(true);
    } else {
      setAnalytics(existing.analytics);
      setMarketing(existing.marketing);
    }
  }, []);

  const save = (nextAnalytics: boolean, nextMarketing: boolean) => {
    const consent: Consent = {
      necessary: true,
      analytics: nextAnalytics,
      marketing: nextMarketing,
      ts: new Date().toISOString(),
    };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
    setBannerOpen(false);
    setManageOpen(false);
  };

  if (bannerOpen) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-50 p-4 sm:p-6 bg-surface-light border-t border-slate-200 shadow-2xl animate-fade-in">
        <div className="mx-auto max-w-7xl flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm text-ink-secondary leading-relaxed">
              We use cookies that are necessary to make this pharmacy site work and keep your medical consultations secure. We would also like to use optional cookies to understand how the site is used and improve your experience. Read our{" "}
              <Link href="/cookie-policy" className="font-bold text-ink-primary underline hover:text-accent-brand">
                Cookie Policy
              </Link>{" "}
              and{" "}
              <Link href="/privacy-policy" className="font-bold text-ink-primary underline hover:text-accent-brand">
                Privacy Notice
              </Link>
              .
            </p>

            {manageOpen && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-surface-brand rounded-2xl border border-slate-200">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                  <input type="checkbox" checked disabled className="rounded accent-accent-brand" />
                  <span>Strictly Necessary (Required)</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={analytics}
                    onChange={(e) => setAnalytics(e.target.checked)}
                    className="rounded accent-accent-brand"
                  />
                  <span>Analytics Cookies</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={marketing}
                    onChange={(e) => setMarketing(e.target.checked)}
                    className="rounded accent-accent-brand"
                  />
                  <span>Marketing Cookies</span>
                </label>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!manageOpen ? (
              <button
                type="button"
                onClick={() => setManageOpen(true)}
                className="text-xs font-bold text-ink-muted hover:text-ink-primary underline px-2 py-1"
              >
                Manage Preferences
              </button>
            ) : (
              <button
                type="button"
                onClick={() => save(analytics, marketing)}
                className="rounded-full border-2 border-accent-brand bg-accent-brand/10 px-5 py-2 text-sm font-bold text-ink-primary hover:bg-accent-brand hover:text-ink-primary transition-colors"
              >
                Save Preferences
              </button>
            )}

            <button
              type="button"
              onClick={() => save(false, false)}
              className="rounded-full border-2 border-primary-brand/20 px-5 py-2 text-sm font-bold text-ink-primary transition-colors hover:border-accent-brand hover:text-accent-brand"
            >
              Reject all
            </button>

            <button
              type="button"
              onClick={() => save(true, true)}
              className="rounded-full bg-primary-brand px-5 py-2 text-sm font-bold text-surface-brand transition-colors hover:bg-accent-brand hover:text-ink-primary"
            >
              Accept all
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setManageOpen(false);
        setBannerOpen(true);
      }}
      aria-label="Manage cookie preferences"
      className="fixed bottom-4 right-4 z-40 text-xs px-3.5 py-2 rounded-full bg-surface-light border border-slate-200 shadow-md text-ink-muted hover:text-ink-primary hover:border-accent-brand transition-all"
    >
      Cookie Preferences
    </button>
  );
}

export default CookieConsent;
