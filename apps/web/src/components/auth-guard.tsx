"use client";

import { useEffect, useState } from "react";
import { useAuth, authActions } from "@/lib/auth-store";
import { fetchCsrfToken } from "@/lib/api-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

async function getValidAccessToken(): Promise<string | null> {
  const store = authActions.getState();

  // 1. If we have an in-memory access token, verify it
  if (store.accessToken) {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${store.accessToken}` },
      credentials: "include",
    });
    if (res.ok) return store.accessToken;
  }

  // 2. No valid access token — try silent refresh using the HttpOnly refresh cookie.
  //    The refresh endpoint requires CSRF validation when the refresh cookie is present.
  //    So we must first fetch a fresh CSRF token (sets the cookie), then send it as a header.
  try {
    const csrfToken = await fetchCsrfToken();
    if (!csrfToken) return null;

    const refreshRes = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "include",
      body: JSON.stringify({}),
    });
    if (!refreshRes.ok) return null;
    const data = await refreshRes.json();
    return data.accessToken;
  } catch {
    return null;
  }
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        authActions.setStatus("loading");
        const token = await getValidAccessToken();

        if (!token) {
          if (!cancelled) authActions.clearAuth();
          if (!cancelled) setChecked(true);
          return;
        }

        const meRes = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "include",
        });

        if (!meRes.ok) {
          if (!cancelled) authActions.clearAuth();
          if (!cancelled) setChecked(true);
          return;
        }

        const user = await meRes.json();
        const csrfToken = await fetchCsrfToken();
        if (!cancelled) authActions.setSession(user, token, csrfToken ?? undefined);
        if (!cancelled) setChecked(true);
      } catch {
        if (!cancelled) authActions.clearAuth();
        if (!cancelled) setChecked(true);
      }
    }

    if (status === "loading") {
      init();
    } else {
      setChecked(true);
    }

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!checked || status === "loading") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading...</p>
        </div>
      </div>
    );
  }

  if (status !== "authenticated") {
    if (typeof window !== "undefined") {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    }
    return null;
  }

  return <>{children}</>;
}