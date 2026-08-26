"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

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
    // Backwards-compat: older binary values.
    if (raw === "accepted") return { necessary: true, analytics: true, marketing: true, ts: new Date().toISOString() };
    if (raw === "declined") return { necessary: true, analytics: false, marketing: false, ts: new Date().toISOString() };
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
      <div className="fixed bottom-0 left-0 right-0 z-50 pointer-events-none">
        <div className="container-page pb-4">
          <div className="pointer-events-auto bg-white rounded-2xl shadow-lg border border-gray-100 p-4 sm:p-5 max-w-3xl mx-auto">
            <p className="text-sm text-text-secondary mb-3">
              We use cookies to keep your account secure, run the site, and understand
              how it&rsquo;s used. Strictly necessary cookies are always on. You can
              choose analytics and marketing cookies &mdash; see our{" "}
              <Link href="/cookie-policy" className="text-primary hover:underline font-medium">
                Cookie Policy
              </Link>
              .
            </p>

            {manageOpen && (
              <div className="space-y-2 mb-4">
                <label className="flex items-center justify-between gap-3 text-sm text-text-secondary">
                  <span>Strictly Necessary <span className="text-text-muted">(always on)</span></span>
                  <input type="checkbox" checked disabled className="accent-primary" />
                </label>
                <label className="flex items-center justify-between gap-3 text-sm text-text-secondary">
                  <span>Analytics</span>
                  <input
                    type="checkbox"
                    checked={analytics}
                    onChange={(e) => setAnalytics(e.target.checked)}
                    className="accent-primary"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-sm text-text-secondary">
                  <span>Marketing</span>
                  <input
                    type="checkbox"
                    checked={marketing}
                    onChange={(e) => setMarketing(e.target.checked)}
                    className="accent-primary"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap gap-2 justify-end">
              {!manageOpen ? (
                <button
                  onClick={() => setManageOpen(true)}
                  className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary rounded-lg transition-colors"
                >
                  Manage
                </button>
              ) : (
                <button
                  onClick={() => save(analytics, marketing)}
                  className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary rounded-lg transition-colors"
                >
                  Save choices
                </button>
              )}
              <button
                onClick={() => save(false, false)}
                className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary rounded-lg transition-colors"
              >
                Reject non-essential
              </button>
              <button onClick={() => save(true, true)} className="btn-primary text-sm py-2 px-5">
                Accept all
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // After consent given, show a small re-open control.
  return (
    <button
      onClick={() => {
        setManageOpen(false);
        setBannerOpen(true);
      }}
      aria-label="Manage cookie preferences"
      className="fixed bottom-4 right-4 z-40 text-xs px-3 py-2 rounded-full bg-white border border-gray-200 shadow-sm text-text-secondary hover:text-primary transition-colors"
    >
      Cookie Preferences
    </button>
  );
}
