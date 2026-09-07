"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Layers,
  FileText,
  Clock,
  ClipboardList,
  MessageSquare,
  Activity,
  Sliders,
  Settings,
  Stethoscope,
  CheckSquare,
  Package,
  Boxes,
  ClipboardCheck,
  LogOut,
  Shield,
  BookOpen,
} from "lucide-react";
import { useAuth, authActions } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";

interface SidebarItem {
  label: string;
  to: string;
  icon: React.ElementType;
  badgeKey?: keyof BadgeData;
  badgeTooltip?: string;
  allowedRoles?: string[];
  allowedPermissions?: string[];
}

interface SidebarSection {
  title?: string;
  allowedRoles?: string[];
  allowedPermissions?: string[];
  items: SidebarItem[];
}

interface BadgeData {
  dashboard?: number;
  orders?: number;
  consultations?: number;
  dispensing?: number;
  lowStock?: number;
  supportTickets?: number;
  waitlist?: number;
  categories?: number;
}

const ALL_STAFF_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"];
const ADMIN_ROLES = ["SuperAdmin", "Admin"];

const sidebarSections: SidebarSection[] = [
  {
    items: [
      {
        label: "Dashboard",
        to: "/",
        icon: LayoutDashboard,
        badgeKey: "dashboard",
        badgeTooltip: "Pending tasks & clinical queues requiring attention",
        allowedRoles: ALL_STAFF_ROLES,
        allowedPermissions: ["system:read"],
      },
    ],
  },
  {
    title: "Clinical Prescribing",
    allowedRoles: ["SuperAdmin", "Admin", "Doctor"],
    allowedPermissions: ["consultations:read", "treatments:read"],
    items: [
      {
        label: "Consultations Review",
        to: "/consultations",
        icon: Stethoscope,
        badgeKey: "consultations",
        badgeTooltip: "Patient consultations waiting for doctor assessment",
        allowedRoles: ["SuperAdmin", "Admin", "Doctor"],
        allowedPermissions: ["consultations:read"],
      },
      {
        label: "Treatments",
        to: "/treatments",
        icon: FileText,
        allowedRoles: ["SuperAdmin", "Admin", "Doctor"],
        allowedPermissions: ["treatments:read"],
      },
      {
        label: "Medical Assessments",
        to: "/questionnaires",
        icon: ClipboardCheck,
        allowedRoles: ["SuperAdmin", "Admin", "Doctor"],
        allowedPermissions: ["treatments:read"],
      },
    ],
  },
  {
    title: "Pharmacy & Dispensary",
    allowedRoles: ["SuperAdmin", "Admin", "Pharmacist"],
    allowedPermissions: ["prescriptions:read", "inventory:read", "products:read", "categories:read"],
    items: [
      {
        label: "Pharmacy Dispense",
        to: "/pharmacy",
        icon: CheckSquare,
        badgeKey: "dispensing",
        badgeTooltip: "Prescriptions ready for physical dispensing",
        allowedRoles: ["SuperAdmin", "Admin", "Pharmacist"],
        allowedPermissions: ["prescriptions:read"],
      },
      {
        label: "Inventory & Stock",
        to: "/inventory",
        icon: Boxes,
        badgeKey: "lowStock",
        badgeTooltip: "Medications at or below low stock threshold",
        allowedRoles: ["SuperAdmin", "Admin", "Pharmacist"],
        allowedPermissions: ["inventory:read"],
      },
      {
        label: "Products Catalog",
        to: "/products",
        icon: Package,
        allowedRoles: ["SuperAdmin", "Admin", "Pharmacist"],
        allowedPermissions: ["products:read"],
      },
      {
        label: "Categories",
        to: "/categories",
        icon: Layers,
        allowedRoles: ADMIN_ROLES,
        allowedPermissions: ["categories:read"],
      },
    ],
  },
  {
    title: "Commerce & Fulfillment",
    allowedRoles: ["SuperAdmin", "Admin", "Support"],
    allowedPermissions: ["orders:read"],
    items: [
      {
        label: "Orders Management",
        to: "/orders",
        icon: ShoppingBag,
        badgeKey: "orders",
        badgeTooltip: "Orders requiring processing or fulfillment",
        allowedRoles: ["SuperAdmin", "Admin", "Support"],
        allowedPermissions: ["orders:read"],
      },
    ],
  },
  {
    title: "Customer Support",
    allowedRoles: ["SuperAdmin", "Admin", "Support"],
    allowedPermissions: ["support:read"],
    items: [
      {
        label: "Support Tickets",
        to: "/support-tickets",
        icon: MessageSquare,
        badgeKey: "supportTickets",
        badgeTooltip: "Open patient support tickets requiring agent reply",
        allowedRoles: ["SuperAdmin", "Admin", "Support"],
        allowedPermissions: ["support:read"],
      },
    ],
  },
  {
    title: "Content & Marketing",
    allowedRoles: ADMIN_ROLES,
    allowedPermissions: ["cms:read", "waitlist:read"],
    items: [
      {
        label: "Blog Articles",
        to: "/blog/posts",
        icon: BookOpen,
        allowedRoles: ADMIN_ROLES,
        allowedPermissions: ["cms:read"],
      },
      {
        label: "Early Access Waitlist",
        to: "/waitlist",
        icon: Clock,
        badgeKey: "waitlist",
        badgeTooltip: "Pending early access waitlist submissions",
        allowedRoles: ADMIN_ROLES,
        allowedPermissions: ["waitlist:read"],
      },
    ],
  },
  {
    title: "System & Governance",
    allowedRoles: ADMIN_ROLES,
    allowedPermissions: ["users:read", "audit:read", "feature_flags:read", "settings:read", "system:read"],
    items: [
      {
        label: "User Management",
        to: "/users",
        icon: Users,
        allowedRoles: ADMIN_ROLES,
        allowedPermissions: ["users:read"],
      },
      {
        label: "Audit Logs",
        to: "/audit-logs",
        icon: ClipboardList,
        allowedRoles: ADMIN_ROLES,
        allowedPermissions: ["audit:read"],
      },
      {
        label: "Feature Flags",
        to: "/feature-flags",
        icon: Sliders,
        allowedRoles: ["SuperAdmin"],
        allowedPermissions: ["feature_flags:read"],
      },
      {
        label: "System Settings",
        to: "/settings",
        icon: Settings,
        allowedRoles: ["SuperAdmin"],
        allowedPermissions: ["settings:read"],
      },
      {
        label: "System Health",
        to: "/health",
        icon: Activity,
        allowedRoles: ADMIN_ROLES,
        allowedPermissions: ["system:read"],
      },
    ],
  },
];

export function AdminNavContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [badges, setBadges] = useState<BadgeData>({});

  const userRoles = user?.roles ?? [];
  const userPermissions = user?.permissions;

  const fetchBadgeCounts = useCallback(async () => {
    try {
      const data = await apiFetch<BadgeData>("/admin/badges");
      if (data) {
        setBadges(data);
      }
    } catch {
      // Gracefully maintain state without crashing
    }
  }, []);

  useEffect(() => {
    fetchBadgeCounts();
    const interval = setInterval(fetchBadgeCounts, 30000);
    return () => clearInterval(interval);
  }, [fetchBadgeCounts]);

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    authActions.clearAuth();
    window.location.href = "/login";
  }

  function getBadgeDisplay(item: SidebarItem): { count?: number; tooltip?: string; isUrgent?: boolean } {
    if (!item.badgeKey) return {};

    const liveVal = badges[item.badgeKey];
    const count = typeof liveVal === "number" && liveVal > 0 ? liveVal : undefined;

    const isUrgent =
      (item.badgeKey === "consultations" ||
        item.badgeKey === "dispensing" ||
        item.badgeKey === "supportTickets" ||
        item.badgeKey === "lowStock") &&
      (count ?? 0) > 0;

    return {
      count,
      tooltip: item.badgeTooltip,
      isUrgent,
    };
  }

  const isAllowed = (target: { allowedPermissions?: string[]; allowedRoles?: string[] }) => {
    if (userPermissions && target.allowedPermissions && target.allowedPermissions.length > 0) {
      return target.allowedPermissions.some((perm) => userPermissions.includes(perm));
    }
    if (target.allowedRoles && target.allowedRoles.length > 0) {
      return target.allowedRoles.some((role) => userRoles.includes(role));
    }
    return true;
  };

  // Filter sections and items strictly based on the logged-in user's permissions / roles
  const visibleSections = sidebarSections
    .map((section) => {
      const sectionAllowed = isAllowed(section);
      if (!sectionAllowed) return null;

      const visibleItems = section.items.filter((item) => isAllowed(item));
      if (visibleItems.length === 0) return null;

      return {
        ...section,
        items: visibleItems,
      };
    })
    .filter((section): section is SidebarSection => section !== null);

  return (
    <div className="space-y-6">
      <nav className="space-y-6" aria-label="Admin Navigation">
        {visibleSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {section.title && (
              <p className="px-3 pb-1 text-xs font-semibold text-ink-muted uppercase tracking-wider text-[10px]">
                {section.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.to === "/"
                    ? pathname === "/" && item.label === "Dashboard"
                    : pathname === item.to || pathname.startsWith(item.to + "/");

                const { count: badgeCount, tooltip, isUrgent } = getBadgeDisplay(item);

                return (
                  <li key={item.label + item.to}>
                    <Link
                      href={item.to}
                      onClick={onNavigate}
                      title={tooltip}
                      className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                        isActive
                          ? "bg-accent-brand/10 text-ink-primary font-semibold shadow-2xs"
                          : "text-ink-secondary hover:bg-slate-50 hover:text-ink-primary"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive
                              ? "text-accent-brand"
                              : "text-ink-primary group-hover:text-accent-brand"
                          }`}
                        />
                        <span className="truncate text-[13px]">{item.label}</span>
                      </div>

                      {badgeCount !== undefined && (
                        <span
                          title={tooltip}
                          className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold transition-all ${
                            isActive
                              ? "bg-accent-brand text-surface-light shadow-xs"
                              : isUrgent
                              ? "bg-accent-brand/15 text-accent-brand border border-accent-brand/30"
                              : "bg-slate-100 text-ink-secondary group-hover:bg-slate-200"
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* User profile & sign out footer */}
      {user && (
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-surface-brand border border-slate-200/60">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-full bg-primary-brand text-[11px] font-extrabold text-surface-brand uppercase">
                {user.email?.[0] ?? "U"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-ink-primary">{user.email}</p>
                <div className="flex items-center gap-1">
                  <Shield className="size-3 text-accent-brand" />
                  <span className="text-[10px] font-semibold text-ink-muted capitalize">
                    {user.roles?.[0]?.replace("_", " ") ?? "Staff"}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors border border-transparent hover:border-rose-100 cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </button>
          <div className="pt-2 text-center text-[10px] text-ink-muted/70 leading-normal border-t border-slate-100/80">
            <span>ExcelRx Platform</span>
            <p className="text-[9px] text-ink-muted/60 mt-0.5">
              Developed by Ghanem Helal Ghanem Ahmed, Mohamed Ashraf Abdelmoneam El-tokhy, and Mohamed Sayed Mohamed El-Sayed
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
