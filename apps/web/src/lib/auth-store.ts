"use client";

import { useSyncExternalStore, useCallback } from "react";
import { useCartStore } from "./cart-store";

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  dateOfBirth?: string | null;
  emailVerified: boolean;
  mfaEnabled: boolean;
  roles: string[];
}

export type AuthStatus = "loading" | "authenticated" | "guest";

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  csrfToken: string | null;
  status: AuthStatus;
  mfaToken: string | null;
}

let state: AuthState = {
  user: null,
  accessToken: null,
  csrfToken: null,
  status: "loading",
  mfaToken: null,
};

const listeners = new Set<() => void>();
function emit() { for (const l of listeners) l(); }

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

function getSnapshot(): AuthState {
  return state;
}

function setState(partial: Partial<AuthState>) {
  state = { ...state, ...partial };
  emit();
}

export function useAuthStore() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useAuth() {
  return useAuthStore();
}

/** Actions — call outside React render if needed */
export const authActions = {
  setSession(user: AuthUser, accessToken: string, csrfToken?: string) {
    setState({ user, accessToken, csrfToken: csrfToken ?? null, mfaToken: null, status: "authenticated" });
  },

  setMfaPending(mfaToken: string) {
    setState({ mfaToken, status: "guest" });
  },

  clearAuth() {
    // Always empty the persisted cart on logout so the next user/session never
    // sees the previous user's items (BUG-22). Cart data is local only and never
    // leaks to the server, but clearing here guarantees isolation on shared devices.
    try {
      useCartStore.getState().clear();
    } catch {
      // cart-store not yet initialised — nothing to clear
    }
    setState({ user: null, accessToken: null, csrfToken: null, mfaToken: null, status: "guest" });
  },

  setStatus(status: AuthStatus) {
    setState({ status });
  },

  setCsrfToken(token: string) {
    setState({ csrfToken: token });
  },

  getState(): AuthState {
    return state;
  },
};
