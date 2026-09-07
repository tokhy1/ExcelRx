"use client";

/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

/**
 * ExcelRx Cookie Consent Management
 *
 * Single source of truth for consent storage, retrieval, and synchronization.
 * Supports localStorage persistence and first-party cookie (`excelrx_consent`),
 * enabling SSR and middleware reads while guarding against blocked storage.
 */

export const CONSENT_STORAGE_KEY = "excelrx_cookie_consent";
export const CONSENT_COOKIE_NAME = "excelrx_consent";
export const CONSENT_MAX_AGE_SECONDS = 396 * 24 * 60 * 60; // ~13 months (UK ICO / PECR limit)
export const CONSENT_VERSION = 1 as const;

export type ConsentStatus = "accepted" | "rejected" | "custom";

export interface CookieConsentState {
  version: typeof CONSENT_VERSION;
  status: ConsentStatus;
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
}

// In-memory fallback for environments with disabled/blocked storage
let memoryState: CookieConsentState | null = null;

/**
 * Parses raw JSON string safely into CookieConsentState.
 */
function parseConsentJson(raw: string): CookieConsentState | null {
  try {
    if (raw === "accepted") {
      return {
        version: CONSENT_VERSION,
        status: "accepted",
        necessary: true,
        analytics: true,
        marketing: true,
        updatedAt: new Date().toISOString(),
      };
    }
    if (raw === "declined" || raw === "rejected") {
      return {
        version: CONSENT_VERSION,
        status: "rejected",
        necessary: true,
        analytics: false,
        marketing: false,
        updatedAt: new Date().toISOString(),
      };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const analytics = Boolean(parsed.analytics);
    const marketing = Boolean(parsed.marketing);
    const status: ConsentStatus =
      parsed.status === "accepted" || parsed.status === "rejected" || parsed.status === "custom"
        ? parsed.status
        : analytics && marketing
        ? "accepted"
        : !analytics && !marketing
        ? "rejected"
        : "custom";

    return {
      version: CONSENT_VERSION,
      status,
      necessary: true,
      analytics,
      marketing,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Reads consent from document cookies if present.
 */
function readCookieConsent(): CookieConsentState | null {
  if (typeof document === "undefined") return null;
  try {
    const cookies = document.cookie.split("; ");
    for (const cookie of cookies) {
      const [name, ...valParts] = cookie.split("=");
      if (name === CONSENT_COOKIE_NAME) {
        const value = decodeURIComponent(valParts.join("="));
        return parseConsentJson(value);
      }
    }
  } catch {
    // Ignored
  }
  return null;
}

/**
 * Reads current stored consent from localStorage, falling back to cookies and memory.
 * Returns `null` if the user has not yet decided (undecided).
 */
export function readConsent(): CookieConsentState | null {
  if (typeof window === "undefined") return memoryState;

  try {
    const localRaw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (localRaw) {
      const parsed = parseConsentJson(localRaw);
      if (parsed) {
        memoryState = parsed;
        return parsed;
      }
    }
  } catch {
    // localStorage access blocked/restricted
  }

  const cookieParsed = readCookieConsent();
  if (cookieParsed) {
    memoryState = cookieParsed;
    return cookieParsed;
  }

  return memoryState;
}

/**
 * Saves consent choices to localStorage, sets the first-party cookie, and notifies subscribers.
 */
export function saveConsent(options: {
  analytics: boolean;
  marketing: boolean;
  status?: ConsentStatus;
}): CookieConsentState {
  const analytics = Boolean(options.analytics);
  const marketing = Boolean(options.marketing);
  const status: ConsentStatus =
    options.status ??
    (analytics && marketing ? "accepted" : !analytics && !marketing ? "rejected" : "custom");

  const consent: CookieConsentState = {
    version: CONSENT_VERSION,
    status,
    necessary: true,
    analytics,
    marketing,
    updatedAt: new Date().toISOString(),
  };

  memoryState = consent;

  if (typeof window !== "undefined") {
    const serialized = JSON.stringify(consent);

    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
    } catch {
      // Ignored if storage disabled
    }

    try {
      const isSecure = window.location.protocol === "https:";
      const cookieStr = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(
        serialized,
      )}; path=/; max-age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${
        isSecure ? "; Secure" : ""
      }`;
      document.cookie = cookieStr;
    } catch {
      // Ignored
    }

    try {
      window.dispatchEvent(new CustomEvent("excelrx:consent-changed", { detail: consent }));
    } catch {
      // Ignored
    }
  }

  return consent;
}

/**
 * Subscribes to consent updates (across tabs and intra-page updates).
 */
export function subscribeConsent(callback: (consent: CookieConsentState | null) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleCustomEvent = (e: Event) => {
    const custom = e as CustomEvent<CookieConsentState>;
    callback(custom.detail ?? readConsent());
  };

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === CONSENT_STORAGE_KEY) {
      callback(readConsent());
    }
  };

  window.addEventListener("excelrx:consent-changed", handleCustomEvent);
  window.addEventListener("storage", handleStorageEvent);

  return () => {
    window.removeEventListener("excelrx:consent-changed", handleCustomEvent);
    window.removeEventListener("storage", handleStorageEvent);
  };
}

/**
 * Dispatches an event requesting the consent banner or preferences panel to open.
 */
export function openConsentPreferences(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("excelrx:open-consent"));
  }
}
