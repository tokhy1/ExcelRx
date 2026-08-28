"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth, authActions } from "@/lib/auth-store";
import { apiFetch, fetchCsrfToken } from "@/lib/api-client";
import { FeatureFlag } from "./feature-flag";
import { CartBadge } from "./cart-badge";

export function AuthButtons() {
  const { user, status } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    if (menuOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  const handleLogout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch { /* cookie cleared regardless */ }
    authActions.clearAuth();
    window.location.href = "/login";
  }, []);

  return (
    <>
      <div className="flex items-center gap-2">
        {status === "loading" ? (
          <div className="flex gap-3 px-2">
            <div className="w-16 h-8 bg-black/5 animate-pulse rounded"></div>
            <div className="w-20 h-8 bg-black/5 animate-pulse rounded"></div>
          </div>
        ) : status === "authenticated" && user ? (
          <div className="relative">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-primary/5 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-sm font-semibold text-primary">
                  {user.firstName?.charAt(0)}{user.lastName?.charAt(0)}
                </span>
              </div>
              <span className="hidden sm:block text-sm font-medium text-text-primary">
                {user.firstName}
              </span>
              <svg className={`w-4 h-4 text-text-secondary transition-transform ${profileOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {profileOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50 animate-fade-in">
                  <div className="px-4 py-3 border-b border-gray-50">
                    <p className="text-sm font-medium text-text-primary">{user.firstName} {user.lastName}</p>
                    <p className="text-xs text-text-muted">{user.email}</p>
                  </div>
                  <Link href="/account" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-text-secondary hover:bg-primary/5 hover:text-primary transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                    My Account
                  </Link>
                  <Link href="/consultations" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-text-secondary hover:bg-primary/5 hover:text-primary transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    My Consultations
                  </Link>
                  <button onClick={() => { setProfileOpen(false); handleLogout(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-error hover:bg-error/5 transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <Link href="/login" className="text-sm font-medium text-text-secondary hover:text-primary transition-colors px-2 sm:px-3 py-2">
              Sign in
            </Link>
            <Link href="/register" className="btn-primary text-sm py-2.5 px-4 sm:px-5">
              Register
            </Link>
          </>
        )}
      </div>
    </>
  );
}

/** Client-side mobile hamburger toggle button + overlay */
export function MobileMenuToggle() {
  const [open, setOpen] = useState(false);
  const { user, status } = useAuth();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const handleLogout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch (_e) {
      void _e;
    }
    authActions.clearAuth();
    setOpen(false);
    window.location.href = "/login";
  }, []);

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className="p-2 -mr-2 text-text-secondary hover:text-primary transition-colors"
        aria-label="Toggle menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
      >
        {open ? (
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Main menu"
            className="fixed right-0 top-0 bottom-0 w-72 bg-white shadow-2xl animate-slide-in-right"
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-50">
              <span className="font-display text-lg font-bold">Excel<span className="text-primary">Rx</span></span>
              <button onClick={() => setOpen(false)} className="p-1 text-text-secondary hover:text-primary">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-4">
              {status === "loading" ? (
                <div className="space-y-3">
                  <div className="w-full h-12 bg-black/5 animate-pulse rounded-lg"></div>
                  <div className="w-full h-12 bg-black/5 animate-pulse rounded-lg"></div>
                </div>
              ) : status === "authenticated" && user ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-surface-warm rounded-lg">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="font-semibold text-primary">{user.firstName?.charAt(0)}{user.lastName?.charAt(0)}</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-text-primary">{user.firstName} {user.lastName}</p>
                      <p className="text-xs text-text-muted">{user.email}</p>
                    </div>
                  </div>
                  <Link href="/account" onClick={() => setOpen(false)} className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-warm transition-colors text-text-secondary hover:text-primary">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                    My Account
                  </Link>
                  <Link href="/consultations" onClick={() => setOpen(false)} className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-warm transition-colors text-text-secondary hover:text-primary">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    My Consultations
                  </Link>
                  <button onClick={handleLogout} className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-error/5 transition-colors text-error">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Link href="/login" onClick={() => setOpen(false)} className="block w-full text-center btn-outline py-3">
                    Sign in
                  </Link>
                  <Link href="/register" onClick={() => setOpen(false)} className="block w-full text-center btn-primary py-3">
                    Register
                  </Link>
                </div>
              )}
              <hr className="my-4 border-gray-100" />
              <nav className="space-y-1">
                <div className="flex items-center justify-between">
                  <Link href="/products" onClick={() => setOpen(false)} className="block p-3 rounded-lg hover:bg-surface-warm text-text-secondary transition-colors">Products</Link>
                  <CartBadge className="px-3" />
                </div>
                <Link href="/treatments" onClick={() => setOpen(false)} className="block p-3 rounded-lg hover:bg-surface-warm text-text-secondary transition-colors">Treatments</Link>
                <FeatureFlag name="blog"><Link href="/blog" onClick={() => setOpen(false)} className="block p-3 rounded-lg hover:bg-surface-warm text-text-secondary transition-colors">Blog</Link></FeatureFlag>
                <Link href="/about" onClick={() => setOpen(false)} className="block p-3 rounded-lg hover:bg-surface-warm text-text-secondary transition-colors">About</Link>
              </nav>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
