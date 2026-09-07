"use client";

import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import {
  CookieConsentState,
  readConsent,
  saveConsent,
  subscribeConsent,
  openConsentPreferences,
  ConsentStatus,
} from "@/lib/consent";

interface ConsentContextType {
  consent: CookieConsentState | null;
  isHydrated: boolean;
  hasDecided: boolean;
  allowAnalytics: boolean;
  allowMarketing: boolean;
  savePreferences: (options: { analytics: boolean; marketing: boolean; status?: ConsentStatus }) => void;
  acceptAll: () => void;
  rejectAll: () => void;
  openPreferences: () => void;
}

const ConsentContext = createContext<ConsentContextType | undefined>(undefined);

export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const current = readConsent();
    setConsent(current);
    setIsHydrated(true);

    const unsubscribe = subscribeConsent((next) => {
      setConsent(next);
    });

    return unsubscribe;
  }, []);

  const value = useMemo<ConsentContextType>(() => {
    return {
      consent,
      isHydrated,
      hasDecided: Boolean(consent),
      allowAnalytics: Boolean(consent?.analytics),
      allowMarketing: Boolean(consent?.marketing),
      savePreferences: (opts) => {
        const updated = saveConsent(opts);
        setConsent(updated);
      },
      acceptAll: () => {
        const updated = saveConsent({ analytics: true, marketing: true, status: "accepted" });
        setConsent(updated);
      },
      rejectAll: () => {
        const updated = saveConsent({ analytics: false, marketing: false, status: "rejected" });
        setConsent(updated);
      },
      openPreferences: openConsentPreferences,
    };
  }, [consent, isHydrated]);

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useConsent(): ConsentContextType {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    throw new Error("useConsent must be used within a ConsentProvider");
  }
  return ctx;
}
