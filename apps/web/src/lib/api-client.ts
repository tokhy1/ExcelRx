"use client";

import { authActions } from "./auth-store";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

export function getApiUrl(): string {
  return API_URL;
}

let refreshPromise: Promise<boolean> | null = null;

async function silentRefresh(): Promise<boolean> {
  const store = authActions.getState();
  try {
    // Fetch a fresh CSRF token first (refresh endpoint requires it)
    const csrfToken = await fetchCsrfToken();
    if (!csrfToken) {
      authActions.clearAuth();
      return false;
    }

    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "include",
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      authActions.clearAuth();
      return false;
    }
    const data = await res.json();
    authActions.setSession(store.user!, data.accessToken, csrfToken);
    return true;
  } catch {
    authActions.clearAuth();
    return false;
  }
}

export async function fetchCsrfToken(): Promise<string | null> {
  try {
    const res = await fetch(`${API_URL}/auth/csrf-token`, {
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
  const url = `${API_URL}${path}`;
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

  if (res.status === 401 && store.accessToken) {
    if (!refreshPromise) {
      refreshPromise = silentRefresh();
    }
    const ok = await refreshPromise;
    refreshPromise = null;

    if (ok) {
      const newStore = authActions.getState();
      headers["Authorization"] = `Bearer ${newStore.accessToken}`;
      res = await fetch(url, { ...fetchOpts, headers });
    } else {
      if (typeof window !== "undefined") {
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      }
      throw new Error("Session expired");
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
