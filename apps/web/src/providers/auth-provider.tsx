"use client";

import { useEffect, useRef } from "react";
import { authActions } from "@/lib/auth-store";
import { fetchCsrfToken, getApiUrl } from "@/lib/api-client";

/**
 * Performs a full session validation cycle:
 *  1. Checks the current access token via GET /auth/me
 *  2. If that fails (expired), attempts a silent refresh via POST /auth/refresh
 *  3. If refresh succeeds, fetches a fresh CSRF token and updates the auth store
 *  4. Returns true if the user is authenticated, false otherwise
 */
export async function validateAndRestoreSession(apiUrl: string): Promise<boolean> {
  const store = authActions.getState();

  // Step 1: Try the current access token if we have one
  if (store.accessToken) {
    const res = await fetch(`${apiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${store.accessToken}` },
      credentials: "include",
    });
    if (res.ok) {
      // Token is still valid — update user data in case it changed (roles etc.)
      // and ensure CSRF token is fresh.
      const user = await res.json();
      const csrfToken = store.csrfToken ?? (await fetchCsrfToken());
      authActions.setSession(user, store.accessToken, csrfToken ?? undefined);
      return true;
    }
  }

  // Step 2: Access token absent or expired — try to refresh via HttpOnly cookie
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

    // Fetch fresh user profile with the new token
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

/**
 * Global authentication initializer.
 * Runs once on application mount to resolve the initial "loading" state.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialized = useRef(false);

  useEffect(() => {
    // Prevent double execution in React StrictMode
    if (initialized.current) return;
    initialized.current = true;

    let cancelled = false;

    async function init() {
      // We only run this global check once. If the store is already populated
      // (e.g. from SSR hydration in the future), we don't overwrite it.
      const status = authActions.getState().status;
      if (status !== "loading") return;

      const apiUrl = getApiUrl();
      try {
        const ok = await validateAndRestoreSession(apiUrl);
        if (cancelled) return;

        if (!ok) {
          authActions.clearAuth(); // sets status to "guest"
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
