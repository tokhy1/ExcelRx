"use client";

import { useAuth } from "@/lib/auth-store";
import { usePathname } from "next/navigation";
import Link from "next/link";

type Role = "SuperAdmin" | "Admin" | "Doctor" | "Pharmacist" | "Support";

interface NavItem {
  label: string;
  href: string;
  icon: string;
  roles?: Role[];
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    section: "Overview",
    items: [
      { label: "Dashboard", href: "/", icon: "📊" },
    ],
  },
  {
    section: "Content",
    items: [
      { label: "CMS Pages", href: "/cms/pages", icon: "📄", roles: ["SuperAdmin", "Admin"] },
      { label: "Blog Posts", href: "/blog/posts", icon: "✍️", roles: ["SuperAdmin", "Admin"] },
    ],
  },
  {
    section: "Commerce",
    items: [
      { label: "Orders", href: "/orders", icon: "📦", roles: ["SuperAdmin", "Admin", "Doctor", "Pharmacist"] },
      { label: "Products", href: "/products", icon: "💊", roles: ["SuperAdmin", "Admin"] },
      { label: "Inventory", href: "/inventory", icon: "🗃️", roles: ["SuperAdmin", "Admin", "Pharmacist"] },
      { label: "Categories", href: "/categories", icon: "📂", roles: ["SuperAdmin", "Admin"] },
      { label: "Treatments", href: "/treatments", icon: "🏥", roles: ["SuperAdmin", "Admin"] },
    ],
  },
  {
    section: "Clinical",
    items: [
      { label: "Consultations", href: "/consultations", icon: "🩺", roles: ["SuperAdmin", "Admin", "Doctor"] },
      { label: "Pharmacy", href: "/pharmacy", icon: "⚕️", roles: ["SuperAdmin", "Admin", "Pharmacist"] },
      { label: "Questionnaires", href: "/questionnaires", icon: "📋", roles: ["SuperAdmin", "Admin", "Doctor"] },
    ],
  },
  {
    section: "Management",
    items: [
      { label: "Users", href: "/users", icon: "👥", roles: ["SuperAdmin", "Admin"] },
      { label: "Waitlist", href: "/waitlist", icon: "📋", roles: ["SuperAdmin", "Admin"] },
      { label: "Support Tickets", href: "/support-tickets", icon: "🎫", roles: ["SuperAdmin", "Admin", "Support"] },
    ],
  },
  {
    section: "System",
    items: [
      { label: "Settings", href: "/settings", icon: "⚙️", roles: ["SuperAdmin", "Admin"] },
      { label: "Audit Logs", href: "/audit-logs", icon: "📝", roles: ["SuperAdmin", "Admin"] },
      { label: "Feature Flags", href: "/feature-flags", icon: "🚩", roles: ["SuperAdmin", "Admin"] },
      { label: "Health", href: "/health", icon: "❤️", roles: ["SuperAdmin", "Admin"] },
    ],
  },
];

interface AdminSidebarProps {
  open?: boolean;
  onClose?: () => void;
}

import { useEffect, useState, useMemo } from "react";
import { apiFetch } from "@/lib/api-client";

export function AdminSidebar({ open = false, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [badges, setBadges] = useState<{ waitlist: number; supportTickets: number } | null>(null);

  useEffect(() => {
    apiFetch<{ waitlist: number; supportTickets: number }>("/admin/badges")
      .then(setBadges)
      .catch(() => {});
  }, [pathname]);

  const userRoles = user?.roles || [];

  const filteredGroups = useMemo(() => {
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !item.roles || item.roles.some((r) => userRoles.includes(r)),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [userRoles]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <aside className={`
      fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 h-[100dvh] overflow-y-auto flex flex-col transition-transform duration-300 ease-in-out
      lg:static lg:translate-x-0
      ${open ? "translate-x-0" : "-translate-x-full"}
    `}>
      <div className="p-5 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-primary">ExcelRx Admin</h1>
          <p className="text-xs text-text-muted mt-1">Management Dashboard</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="lg:hidden text-text-muted hover:text-text-primary p-1" aria-label="Close menu">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        )}
      </div>
      <nav role="menu" aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-6">
        {filteredGroups.map((group) => (
          <div key={group.section}>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              {group.section}
            </h3>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href} role="menuitem">
                    <Link
                      href={item.href}
                      onClick={() => onClose && onClose()}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-text-secondary hover:bg-gray-50 hover:text-text-primary"
                      }`}
                    >
                      <span className="text-base" aria-hidden="true">{item.icon}</span>
                      <span className="flex-1">{item.label}</span>
                      {badges && item.href === "/waitlist" && badges.waitlist > 0 && (
                        <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded-full text-xs font-bold">{badges.waitlist}</span>
                      )}
                      {badges && item.href === "/support-tickets" && badges.supportTickets > 0 && (
                        <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded-full text-xs font-bold">{badges.supportTickets}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
