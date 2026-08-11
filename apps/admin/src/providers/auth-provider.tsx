"use client";

import { useEffect, useRef } from "react";
import { authActions } from "@/lib/auth-store";
import { fetchCsrfToken, getApiUrl } from "@/lib/api-client";

export async function validateAndRestoreSession(apiUrl: string): Promise<boolean> {
  const store = authActions.getState();

  if (store.accessToken) {
    const res = await fetch(`${apiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${store.accessToken}` },
      credentials: "include",
    });
    if (res.ok) {
      const user = await res.json();
      const csrfToken = store.csrfToken ?? (await fetchCsrfToken());
      authActions.setSession(user, store.accessToken, csrfToken ?? undefined);
      return true;
    }
  }

  try {
    const csrfToken = await fetchCsrfToken();
    if (!csrfToken) return false;

    const refreshRes = await fetch(`${apiUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "include",
      body: JSON.stringify({}),
    });

    if (!refreshRes.ok) return false;

    const { accessToken } = await refreshRes.json();

    const meRes = await fetch(`${apiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentials: "include",
    });

    if (!meRes.ok) return false;

    const user = await meRes.json();
    authActions.setSession(user, accessToken, csrfToken);
    return true;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    let cancelled = false;

    async function init() {
      const status = authActions.getState().status;
      if (status !== "loading") return;

      const apiUrl = getApiUrl();
      try {
        const ok = await validateAndRestoreSession(apiUrl);
        if (cancelled) return;
        if (!ok) {
          authActions.clearAuth();
        }
      } catch {
        if (cancelled) return;
        authActions.clearAuth();
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, []);

  return <>{children}</>;
}
