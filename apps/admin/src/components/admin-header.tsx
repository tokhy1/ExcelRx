"use client";

import { useAuth, authActions } from "@/lib/auth-store";
import { getApiUrl } from "@/lib/api-client";
import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

export function AdminHeader({ onToggleSidebar, sidebarOpen = false }: { onToggleSidebar?: () => void; sidebarOpen?: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && open) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setFocusedIndex(-1);
      setTimeout(() => {
        if (menuRef.current) {
          menuRef.current.focus();
        }
      }, 0);
    }
  }, [open]);

  useEffect(() => {
    if (focusedIndex >= 0 && itemRefs.current[focusedIndex]) {
      itemRefs.current[focusedIndex]?.focus();
    }
  }, [focusedIndex]);

  const getMenuItems = useCallback((): HTMLButtonElement[] => {
    if (!menuRef.current) return [];
    return Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
  }, []);

  const handleMenuKeyDown = useCallback((e: React.KeyboardEvent) => {
    const items = getMenuItems();
    const count = items.length;
    if (count === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1) % count);
        break;
      case "ArrowUp":
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 + count) % count);
        break;
      case "Home":
        e.preventDefault();
        setFocusedIndex(0);
        break;
      case "End":
        e.preventDefault();
        setFocusedIndex(count - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (focusedIndex >= 0 && items[focusedIndex]) {
          items[focusedIndex].click();
        }
        break;
      case "Escape":
        e.preventDefault();
        setOpen(false);
        break;
    }
  }, [focusedIndex, getMenuItems]);

  async function logout() {
    try {
      await fetch(`${getApiUrl()}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (_e) {
      void _e;
    }
    authActions.clearAuth();
    router.push("/login");
  }

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 md:px-6 shrink-0">
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            aria-expanded={sidebarOpen}
            aria-haspopup="menu"
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
            className="lg:hidden p-2 -ml-2 text-text-muted hover:text-text-primary rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
          </button>
        )}
        <div className="hidden sm:flex items-center gap-3">
          <span className="text-sm text-text-muted">Welcome back,</span>
          <span className="text-sm font-semibold text-text-primary">
            {user?.firstName} {user?.lastName}
          </span>
          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-primary/10 text-primary hidden md:inline-flex">
            {user?.roles?.join(", ") || "User"}
          </span>
        </div>
      </div>
      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label="User menu"
          className="w-9 h-9 rounded-full bg-primary text-text-inverse flex items-center justify-center text-sm font-semibold hover:bg-primary-light transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-2"
        >
          {user?.firstName?.[0]}{user?.lastName?.[0]}
        </button>
        {open && (
          <div
            ref={menuRef}
            role="menu"
            aria-orientation="vertical"
            tabIndex={-1}
            onKeyDown={handleMenuKeyDown}
            className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 outline-none"
          >
            <div className="px-4 py-2 border-b border-gray-100 sm:hidden">
              <p className="text-sm font-semibold text-text-primary">{user?.firstName} {user?.lastName}</p>
              <p className="text-xs font-medium text-primary mt-0.5">{user?.roles?.join(", ")}</p>
            </div>
            <div className="px-4 py-2 border-b border-gray-100 hidden sm:block">
              <p className="text-sm font-medium text-text-primary truncate">{user?.email}</p>
            </div>
            <button
              ref={(el) => { itemRefs.current[0] = el; }}
              role="menuitem"
              tabIndex={-1}
              onClick={logout}
              className="w-full text-left px-4 py-2 text-sm text-error hover:bg-red-50 transition-colors focus:outline-none focus:bg-red-50"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
