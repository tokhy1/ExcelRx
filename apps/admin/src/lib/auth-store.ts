"use client";

import { useSyncExternalStore } from "react";

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  emailVerified: boolean;
  mustChangePassword?: boolean;
  mfaEnabled: boolean;
  roles: string[];
  permissions?: string[];
}

export type AuthStatus = "loading" | "authenticated" | "guest";

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  csrfToken: string | null;
  status: AuthStatus;
  mfaToken: string | null;
  impersonatingUserId: string | null;
  impersonatingUserName: string | null;
}

let state: AuthState = {
  user: null,
  accessToken: null,
  csrfToken: null,
  status: "loading",
  mfaToken: null,
  impersonatingUserId: null,
  impersonatingUserName: null,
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

export const authActions = {
  setSession(user: AuthUser, accessToken: string, csrfToken?: string) {
    setState({ user, accessToken, csrfToken: csrfToken ?? null, mfaToken: null, status: "authenticated" });
  },

  clearAuth() {
    setState({ user: null, accessToken: null, csrfToken: null, mfaToken: null, status: "guest", impersonatingUserId: null, impersonatingUserName: null });
  },

  setStatus(status: AuthStatus) {
    setState({ status });
  },

  setCsrfToken(token: string) {
    setState({ csrfToken: token });
  },

  startImpersonation(userId: string, userName: string) {
    setState({ impersonatingUserId: userId, impersonatingUserName: userName });
  },

  stopImpersonation() {
    setState({ impersonatingUserId: null, impersonatingUserName: null });
  },

  getState(): AuthState {
    return state;
  },
};
