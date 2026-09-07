"use client";

/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

import { authActions } from "./auth-store";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

export function getApiUrl(): string {
  if (typeof window !== "undefined") {
    const envUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!envUrl || envUrl.startsWith("http://localhost:8080") || envUrl === "/api" || envUrl === "/api/v1") {
      return "/api";
    }
    return envUrl;
  }
  return process.env.NEXT_PUBLIC_API_URL || "/api";
}

let refreshPromise: Promise<boolean> | null = null;

async function silentRefresh(): Promise<boolean> {
  try {
    // Fetch a fresh CSRF token first (refresh endpoint requires it)
    const csrfToken = await fetchCsrfToken();
    if (!csrfToken) {
      authActions.clearAuth();
      return false;
    }

    const apiUrl = getApiUrl();
    const refreshRes = await fetch(`${apiUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "include",
      body: JSON.stringify({}),
    });
    if (!refreshRes.ok) {
      authActions.clearAuth();
      return false;
    }
    const { accessToken } = await refreshRes.json();

    // Re-fetch /auth/me with the new token to get fresh user data
    // (avoids using a potentially stale user object from the old store state)
    const meRes = await fetch(`${apiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentials: "include",
    });
    if (!meRes.ok) {
      authActions.clearAuth();
      return false;
    }
    const user = await meRes.json();
    authActions.setSession(user, accessToken, csrfToken);
    return true;
  } catch {
    authActions.clearAuth();
    return false;
  }
}

export async function fetchCsrfToken(): Promise<string | null> {
  try {
    const res = await fetch(`${getApiUrl()}/auth/csrf-token`, {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = await res.json();
    const token: string = data.token;
    authActions.setCsrfToken(token);
    return token;
  } catch {
    return null;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const store = authActions.getState();
  const url = `${getApiUrl()}${path}`;
  const isMutating = ["POST", "PATCH", "PUT", "DELETE"].includes(options.method?.toUpperCase() ?? "GET");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (store.accessToken) {
    headers["Authorization"] = `Bearer ${store.accessToken}`;
  }

  if (isMutating && store.csrfToken) {
    headers["X-CSRF-Token"] = store.csrfToken;
  }

  const fetchOpts: RequestInit = {
    ...options,
    headers,
    credentials: "include",
  };

  let res = await fetch(url, fetchOpts);

  // Attempt a silent token refresh on any 401 — regardless of whether we
  // currently have an access token in the store. If the store was already
  // cleared (e.g. from a previous failed request), we still try the
  // refresh cookie path before giving up and redirecting.
  if (res.status === 401) {
    if (!refreshPromise) {
      refreshPromise = silentRefresh();
    }
    const ok = await refreshPromise;
    refreshPromise = null;

    if (ok) {
      const newStore = authActions.getState();
      if (newStore.accessToken) headers["Authorization"] = `Bearer ${newStore.accessToken}`;
      if (newStore.csrfToken && isMutating) headers["X-CSRF-Token"] = newStore.csrfToken;
      res = await fetch(url, { ...fetchOpts, headers });
    } else {
      // Redirect to login preserving the current page as redirect target.
      // Use router-compatible approach: push is not available here (api-client
      // is not a hook), so we use a custom event the auth-buttons can listen
      // to, or fall back to location.href only in the browser.
      if (typeof window !== "undefined") {
        const dest = window.location.pathname + window.location.search;
        window.location.href = `/login?redirect=${encodeURIComponent(dest)}`;
      }
      throw new Error("Session expired. Please log in again.");
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError(res.status, (body as any).detail || (body as any).message || res.statusText, body);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: any,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
