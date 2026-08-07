"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, authActions } from "@/lib/auth-store";
import { fetchCsrfToken, getApiUrl } from "@/lib/api-client";

async function getValidAccessToken(apiUrl: string): Promise<string | null> {
  const store = authActions.getState();

  if (store.accessToken) {
    const res = await fetch(`${apiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${store.accessToken}` },
      credentials: "include",
    });
    if (res.ok) return store.accessToken;
  }

  try {
    const csrfToken = await fetchCsrfToken();
    if (!csrfToken) return null;

    const refreshRes = await fetch(`${apiUrl}/auth/refresh`, {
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
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const apiUrl = getApiUrl();
      try {
        authActions.setStatus("loading");
        const token = await getValidAccessToken(apiUrl);

        if (!token) {
          if (!cancelled) authActions.clearAuth();
          if (!cancelled) {
            setRedirecting(true);
            const dest = window.location.pathname + window.location.search;
            router.push(`/login?redirect=${encodeURIComponent(dest)}`);
          }
          return;
        }

        const meRes = await fetch(`${apiUrl}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "include",
        });

        if (!meRes.ok) {
          if (!cancelled) authActions.clearAuth();
          if (!cancelled) {
            setRedirecting(true);
            const dest = window.location.pathname + window.location.search;
            router.push(`/login?redirect=${encodeURIComponent(dest)}`);
          }
          return;
        }

        const user = await meRes.json();
        const csrfToken = await fetchCsrfToken();
        if (!cancelled) authActions.setSession(user, token, csrfToken ?? undefined);
        if (!cancelled) setChecked(true);
      } catch {
        if (!cancelled) authActions.clearAuth();
        if (!cancelled) {
          setRedirecting(true);
          const dest = window.location.pathname + window.location.search;
          router.push(`/login?redirect=${encodeURIComponent(dest)}`);
        }
      }
    }

    // Always re-validate: if the store says "guest" the token refresh will
    // confirm and redirect; if "authenticated" it double-checks the token
    // is still valid against /auth/me.
    init();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (redirecting) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Redirecting to login...</p>
        </div>
      </div>
    );
  }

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

  return <>{children}</>;
}
