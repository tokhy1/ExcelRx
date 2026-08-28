"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, authActions } from "@/lib/auth-store";
import { AuthGuard } from "@/components/auth-guard";
import { apiFetch } from "@/lib/api-client";
import {
  LayoutDashboard,
  User,
  ShoppingBag,
  ClipboardList,
  MapPin,
  Shield,
  FileHeart,
  Bell,
  Download,
  HelpCircle,
  LogOut,
  Menu,
  X,
} from "lucide-react";

const navItems = [
  { label: "Overview", href: "/account", icon: LayoutDashboard },
  { label: "Profile", href: "/account/profile", icon: User },
  { label: "Orders", href: "/account/orders", icon: ShoppingBag },
  { label: "Consultations", href: "/account/consultations", icon: ClipboardList },
  { label: "Addresses", href: "/account/addresses", icon: MapPin },
  { label: "Security", href: "/account/security", icon: Shield },
  { label: "Medical History", href: "/account/medical-history", icon: FileHeart },
  { label: "Notifications", href: "/account/notifications", icon: Bell },
  { label: "Data Export", href: "/account/data-export", icon: Download },
  { label: "Support", href: "/account/support", icon: HelpCircle },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <AccountLayoutContent>{children}</AccountLayoutContent>
    </AuthGuard>
  );
}

function AccountLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, status } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    authActions.clearAuth();
    window.location.href = "/login";
  };

  if (status === "loading" || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
        <div className="text-center">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted mt-4">Loading your account...</p>
        </div>
      </div>
    );
  }

  const initials = `${user.firstName?.charAt(0) ?? ""}${user.lastName?.charAt(0) ?? ""}`.toUpperCase();

  return (
    <div className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Mobile Navigation Toggle Bar */}
        <div className="lg:hidden mb-6 flex items-center justify-between p-4 bg-surface-light rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-full bg-primary-brand text-xs font-bold text-surface-brand">
              {initials}
            </div>
            <div>
              <p className="text-sm font-bold text-ink-primary">{user.firstName} {user.lastName}</p>
              <p className="text-xs text-ink-muted">Account Navigation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="p-2 text-ink-primary hover:bg-slate-100 rounded-lg transition-colors"
          >
            {mobileNavOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {mobileNavOpen && (
          <div className="lg:hidden mb-6 p-4 bg-surface-light rounded-2xl border border-slate-200 shadow-lg space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/account" && pathname?.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-accent-brand/10 text-accent-brand font-bold"
                      : "text-ink-secondary hover:bg-surface-brand hover:text-ink-primary"
                  }`}
                >
                  <Icon className={`size-4 shrink-0 ${isActive ? "text-accent-brand" : "text-ink-muted"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="size-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        <div className="flex flex-col gap-8 lg:flex-row">
          {/* Desktop Sidebar */}
          <nav className="hidden lg:block w-64 shrink-0" aria-label="Account Navigation">
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm">
              <div className="flex items-center gap-3 pb-6 border-b border-slate-100 mb-4">
                <div className="flex size-11 items-center justify-center rounded-full bg-primary-brand text-sm font-bold text-surface-brand">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-ink-primary">{user.firstName} {user.lastName}</p>
                  <p className="truncate text-xs text-ink-muted">{user.email}</p>
                </div>
              </div>

              <ul className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/account" && pathname?.startsWith(item.href));

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                          isActive
                            ? "bg-accent-brand/10 text-accent-brand font-bold"
                            : "text-ink-secondary hover:bg-surface-brand hover:text-ink-primary"
                        }`}
                      >
                        <Icon className={`size-4 shrink-0 ${isActive ? "text-accent-brand" : "text-ink-muted"}`} />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
                <li className="pt-2 border-t border-slate-100 mt-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="size-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </li>
              </ul>
            </div>
          </nav>

          {/* Main Account Content Area */}
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </div>
  );
}
