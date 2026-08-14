"use client";

import { useAuth } from "@/lib/auth-store";
import { usePathname } from "next/navigation";
import Link from "next/link";

const navItems = [
  {
    section: "Overview",
    items: [
      { label: "Dashboard", href: "/", icon: "📊" },
    ],
  },
  {
    section: "Content",
    items: [
      { label: "CMS Pages", href: "/cms/pages", icon: "📄" },
      { label: "Blog Posts", href: "/blog/posts", icon: "✍️" },
      { label: "Menus", href: "/cms/menus", icon: "🔗" },
    ],
  },
  {
    section: "Commerce",
    items: [
      { label: "Orders", href: "/orders", icon: "📦" },
      { label: "Products", href: "/products", icon: "💊" },
      { label: "Inventory", href: "/inventory", icon: "🗃️" },
      { label: "Coupons", href: "/coupons", icon: "🏷️" },
      { label: "Categories", href: "/categories", icon: "📂" },
      { label: "Treatments", href: "/treatments", icon: "🏥" },
    ],
  },
  {
    section: "Clinical",
    items: [
      { label: "Consultations", href: "/consultations", icon: "🩺" },
      { label: "Pharmacy", href: "/pharmacy", icon: "⚕️" },
      { label: "Questionnaires", href: "/questionnaires", icon: "📋" },
    ],
  },
  {
    section: "Management",
    items: [
      { label: "Users", href: "/users", icon: "👥" },
      { label: "Reviews", href: "/reviews", icon: "⭐" },
      { label: "Waitlist", href: "/waitlist", icon: "📋" },
      { label: "Support Tickets", href: "/support-tickets", icon: "🎫" },
    ],
  },
  {
    section: "System",
    items: [
      { label: "Audit Logs", href: "/audit-logs", icon: "📝" },
      { label: "Feature Flags", href: "/feature-flags", icon: "🚩" },
      { label: "Health", href: "/health", icon: "❤️" },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <aside className="w-64 bg-white border-r border-gray-200 h-screen overflow-y-auto flex flex-col">
      <div className="p-5 border-b border-gray-100">
        <h1 className="text-lg font-bold text-primary">ExcelRx Admin</h1>
        <p className="text-xs text-text-muted mt-1">Management Dashboard</p>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-6">
        {navItems.map((group) => (
          <div key={group.section}>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              {group.section}
            </h3>
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive(item.href)
                        ? "bg-primary/10 text-primary"
                        : "text-text-secondary hover:bg-gray-50 hover:text-text-primary"
                    }`}
                  >
                    <span className="text-base">{item.icon}</span>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
