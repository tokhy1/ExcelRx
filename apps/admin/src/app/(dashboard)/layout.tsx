"use client";

import { useState, useEffect, useCallback, Suspense, useMemo } from "react";
import { usePathname } from "next/navigation";
import { AuthGuard } from "@/components/auth-guard";
import { AdminSidebar, navGroups } from "@/components/admin-sidebar";
import { AdminHeader } from "@/components/admin-header";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Gate each route by the SAME role map the sidebar uses, so what a role can
  // see in the nav is exactly what it can open. This admits Support to the
  // Dashboard and Support Tickets (roles include Support) while still blocking
  // them from Users/Orders/etc., instead of the previous coarse list that
  // denied every non-[SuperAdmin/Admin/Doctor/Pharmacist] role at the shell.
  const requiredRoles = useMemo(() => {
    for (const group of navGroups) {
      for (const item of group.items) {
        if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
          return item.roles;
        }
      }
    }
    return undefined;
  }, [pathname]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const closeAllOverlays = useCallback(() => {
    setSidebarOpen(false);
    document.querySelectorAll<HTMLElement>('[aria-expanded="true"]').forEach((el) => {
      el.click();
    });
    const openMenus = document.querySelectorAll<HTMLElement>('[role="menu"]');
    openMenus.forEach((menu) => {
      const parent = menu.closest<HTMLElement>(".relative");
      if (parent) {
        const trigger = parent.querySelector<HTMLElement>('[aria-haspopup="menu"]');
        if (trigger && trigger.getAttribute("aria-expanded") === "true") {
          trigger.click();
        }
      }
    });
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[type="search"], input[placeholder*="earch"]'
        );
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
      }

      if (e.key === "Escape") {
        closeAllOverlays();
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "?") {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [closeAllOverlays]);

  return (
    <AuthGuard requiredRoles={requiredRoles}>
      <div className="flex h-[100dvh] overflow-hidden bg-surface-cool">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 bg-primary text-white px-4 py-2 rounded shadow-lg">
          Skip to content
        </a>

        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex-1 flex flex-col overflow-hidden w-full max-w-full">
          <AdminHeader sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen(true)} />
          <main id="main-content" className="flex-1 overflow-y-auto p-4 md:p-6 bg-surface-cool w-full">
            <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" role="status" aria-label="Loading content" /></div>}>
              {children}
            </Suspense>
          </main>
        </div>

        <div className="fixed bottom-4 right-4 z-50">
          <button
            onClick={() => setShowShortcuts((prev) => !prev)}
            aria-label="Keyboard shortcuts help"
            aria-expanded={showShortcuts}
            className="w-8 h-8 rounded-full bg-gray-200 hover:bg-gray-300 text-text-secondary hover:text-text-primary flex items-center justify-center text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            ?
          </button>
          {showShortcuts && (
            <div
              role="tooltip"
              className="absolute bottom-10 right-0 w-64 bg-gray-900 text-white rounded-lg shadow-xl p-4 text-sm"
            >
              <h3 className="font-semibold mb-3 text-white">Keyboard Shortcuts</h3>
              <ul className="space-y-2">
                <li className="flex items-center justify-between">
                  <span className="text-gray-300">Focus search</span>
                  <span className="flex gap-1">
                    <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-xs font-mono">Ctrl</kbd>
                    <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-xs font-mono">K</kbd>
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-gray-300">Close overlays</span>
                  <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-xs font-mono">Esc</kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-gray-300">Toggle shortcuts</span>
                  <span className="flex gap-1">
                    <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-xs font-mono">Ctrl</kbd>
                    <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-xs font-mono">Shift</kbd>
                    <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-xs font-mono">?</kbd>
                  </span>
                </li>
              </ul>
              <div className="mt-3 pt-2 border-t border-gray-700 text-xs text-gray-400">
                On Mac, use <kbd className="px-1 py-0.5 bg-gray-700 rounded text-xs font-mono">Cmd</kbd> instead of <kbd className="px-1 py-0.5 bg-gray-700 rounded text-xs font-mono">Ctrl</kbd>
              </div>
            </div>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
