"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { AuthGuard } from "@/components/auth-guard";
import { AdminNavContent } from "@/components/admin-sidebar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <AuthGuard>
      <div className="min-h-screen bg-surface-brand p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-[1520px]">
          {/* Mobile Drawer Backdrop */}
          <div
            className={`fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden transition-opacity duration-300 ${
              mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />

          {/* Mobile Drawer Aside */}
          <aside
            className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-surface-light border-r border-slate-200 shadow-2xl p-4 overflow-y-auto lg:hidden transition-transform duration-300 ease-in-out ${
              mobileOpen ? "translate-x-0" : "-translate-x-full"
            }`}
            role="dialog"
            aria-modal="true"
            aria-label="Admin Navigation Drawer"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-extrabold text-ink-primary">Admin Portal</h2>
                <p className="text-[11px] text-ink-muted">Control Panel</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-ink-primary hover:bg-slate-100 transition-colors focus:outline-none"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <AdminNavContent onNavigate={() => setMobileOpen(false)} />
          </aside>

          {/* Desktop & Mobile Main Layout */}
          <div className="flex flex-col gap-6 lg:gap-8 lg:flex-row items-start">
            {/* Desktop Sticky Sidebar */}
            <aside className="hidden lg:block w-64 shrink-0 sticky top-6 z-10">
              <div className="rounded-2xl border border-slate-200/80 bg-surface-light p-3.5 shadow-xs">
                <AdminNavContent />
              </div>
            </aside>

            {/* Main Content Area */}
            <main className="min-w-0 flex-1 w-full">
              {/* Mobile Top Header */}
              <div className="lg:hidden flex items-center justify-between gap-3 mb-6 rounded-2xl border border-slate-200/80 bg-surface-light p-3.5 shadow-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="inline-flex items-center justify-center p-2 rounded-xl text-ink-primary hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-brand/50"
                    aria-label="Open menu"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div>
                    <h1 className="text-sm font-extrabold text-ink-primary leading-tight">Admin Portal</h1>
                    <p className="text-[11px] text-ink-muted leading-tight">Control Panel & Operations</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Live
                  </span>
                </div>
              </div>

              {children}
            </main>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
