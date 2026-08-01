"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const CONSENT_KEY = "excelrx_cookie_consent";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(CONSENT_KEY);
    if (!consent) setVisible(true);
  }, []);

  const handleAccept = () => {
    localStorage.setItem(CONSENT_KEY, "accepted");
    setVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem(CONSENT_KEY, "declined");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 pointer-events-none">
      <div className="container-page pb-4">
        <div className="pointer-events-auto bg-white rounded-2xl shadow-lg border border-gray-100 p-4 sm:p-5 max-w-3xl mx-auto flex flex-col sm:flex-row items-center gap-4">
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm text-text-secondary">
              We use cookies to improve your experience and analyze site traffic. By clicking &ldquo;Accept&rdquo;, you agree to our{" "}
              <Link href="/cookie-policy" className="text-primary hover:underline font-medium">Cookie Policy</Link>.
            </p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={handleDecline} className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary rounded-lg transition-colors">
              Decline
            </button>
            <button onClick={handleAccept} className="btn-primary text-sm py-2 px-5">
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}