"use client";

import { useAuth } from "@/lib/auth-store";
import { usePathname } from "next/navigation";
import { ProfileDropdown } from "@/components/widgets/profile-dropdown";
import { Menu, Search, Command } from "lucide-react";

export function AdminHeader({
  onToggleSidebar,
  sidebarOpen = false,
}: {
  onToggleSidebar?: () => void;
  sidebarOpen?: boolean;
}) {
  const { user } = useAuth();
  const pathname = usePathname();

  // Generate readable section title from pathname
  const sectionTitle = (() => {
    if (pathname === "/") return "Dashboard Overview";
    const segments = pathname.split("/").filter(Boolean);
    if (!segments.length) return "Dashboard";
    const main = (segments[0] ?? "")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return main || "Dashboard";
  })();

  return (
    <header className="h-16 bg-surface-light border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 shrink-0 z-30">
      {/* Left section: mobile toggle + page breadcrumb / title */}
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            className="lg:hidden p-2 -ml-2 text-ink-muted hover:text-ink-primary rounded-xl hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-brand/40"
          >
            <Menu className="size-5" />
          </button>
        )}

        <div className="flex items-center gap-2">
          <span className="text-sm font-extrabold text-ink-primary tracking-tight">
            {sectionTitle}
          </span>
          <span className="hidden sm:inline-block text-xs text-ink-muted">·</span>
          <span className="hidden sm:inline-block text-xs text-ink-secondary font-medium">
            Welcome, {user?.firstName || "Admin"}
          </span>
        </div>
      </div>

      {/* Right section: Search bar & Profile Dropdown */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Search trigger */}
        <div className="relative hidden md:block">
          <div className="relative flex items-center">
            <Search className="absolute left-3 size-4 text-ink-muted pointer-events-none" />
            <input
              type="search"
              placeholder="Search anything... (Ctrl+K)"
              className="w-56 lg:w-64 pl-9 pr-8 py-1.5 text-xs rounded-xl bg-slate-100 border border-transparent placeholder:text-ink-muted text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
            />
            <div className="absolute right-2.5 flex items-center pointer-events-none text-[10px] font-bold text-ink-muted bg-slate-200/80 px-1.5 py-0.5 rounded-md">
              <Command className="size-2.5 mr-0.5" />K
            </div>
          </div>
        </div>

        {/* User Profile Menu */}
        <ProfileDropdown />
      </div>
    </header>
  );
}

export default AdminHeader;
