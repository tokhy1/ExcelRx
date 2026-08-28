"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesCombined,
  ChartSpline,
  Users,
  ChartPie,
  Hash,
  ArrowRightLeft,
  Clock,
  ClipboardList,
  Crown,
  SquareActivity,
  CalendarClock,
  Undo2,
  Settings,
  Stethoscope,
  CheckSquare,
  ShoppingBag,
  FileText,
  Boxes,
  ClipboardCheck,
  LogOut,
  Shield,
  Bell,
} from "lucide-react";
import { useAuth, authActions } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";

interface SidebarItem {
  label: string;
  to: string;
  icon: React.ElementType;
  badgeKey?: keyof BadgeData;
  defaultBadge?: number;
  badgeTooltip?: string;
}

interface SidebarSection {
  title?: string;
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

const sidebarSections: SidebarSection[] = [
  {
    items: [
      {
        label: "Dashboard",
        to: "/",
        icon: ChartNoAxesCombined,
        badgeKey: "dashboard",
        defaultBadge: 5,
        badgeTooltip: "Total operational tasks & queues requiring review",
      },
    ],
  },
  {
    title: "Pages",
    items: [
      {
        label: "Content Performance",
        to: "/orders",
        icon: ChartSpline,
        badgeKey: "orders",
        defaultBadge: undefined,
        badgeTooltip: "Orders requiring processing or payment capture",
      },
      {
        label: "Audience Insight",
        to: "/users",
        icon: Users,
      },
      {
        label: "Engagement Metrics",
        to: "/",
        icon: ChartPie,
      },
      {
        label: "Hashtag Performance",
        to: "/categories",
        icon: Hash,
        badgeKey: "categories",
        defaultBadge: 3,
        badgeTooltip: "Active taxonomy & medical categories",
      },
      {
        label: "Competitor Analysis",
        to: "/treatments",
        icon: ArrowRightLeft,
      },
      {
        label: "Campaign Tracking",
        to: "/waitlist",
        icon: Clock,
        badgeKey: "waitlist",
        defaultBadge: undefined,
        badgeTooltip: "Pending early access waitlist submissions",
      },
      {
        label: "Sentiment Tracking",
        to: "/audit-logs",
        icon: ClipboardList,
      },
      {
        label: "Influencer",
        to: "/support-tickets",
        icon: Crown,
        badgeKey: "supportTickets",
        defaultBadge: undefined,
        badgeTooltip: "Open patient support tickets requiring agent reply",
      },
    ],
  },
  {
    title: "Clinical & Operations",
    items: [
      {
        label: "Prescriptions Review",
        to: "/consultations",
        icon: Stethoscope,
        badgeKey: "consultations",
        defaultBadge: 8,
        badgeTooltip: "Prescriptions waiting for prescriber doctor review",
      },
      {
        label: "Pharmacy Dispense",
        to: "/pharmacy",
        icon: CheckSquare,
        badgeKey: "dispensing",
        defaultBadge: 6,
        badgeTooltip: "Approved prescriptions queued for dispensary fulfillment",
      },
      {
        label: "Products Catalog",
        to: "/products",
        icon: ShoppingBag,
      },
      {
        label: "Inventory & Stock",
        to: "/inventory",
        icon: Boxes,
        badgeKey: "lowStock",
        defaultBadge: undefined,
        badgeTooltip: "SKU variants at or below low-stock threshold",
      },
      {
        label: "Medical Assessments",
        to: "/questionnaires",
        icon: ClipboardCheck,
      },
      {
        label: "Clinical Treatments",
        to: "/treatments",
        icon: FileText,
      },
    ],
  },
  {
    title: "Supporting Features",
    items: [
      {
        label: "Real Time Monitoring",
        to: "/health",
        icon: SquareActivity,
      },
      {
        label: "Schedule Post & Calendar",
        to: "/feature-flags",
        icon: CalendarClock,
      },
      {
        label: "Report & Export",
        to: "/blog/posts",
        icon: Undo2,
      },
      {
        label: "Settings & Integrations",
        to: "/settings",
        icon: Settings,
      },
      {
        label: "User Management",
        to: "/users",
        icon: Users,
      },
    ],
  },
];

export function AdminNavContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [badges, setBadges] = useState<BadgeData>({
    dashboard: 5,
    categories: 3,
    consultations: 8,
    dispensing: 6,
    orders: 0,
    supportTickets: 0,
    waitlist: 0,
    lowStock: 0,
  });

  const fetchBadgeCounts = useCallback(async () => {
    try {
      const data = await apiFetch<BadgeData>("/admin/badges");
      if (data) {
        setBadges((prev) => ({
          ...prev,
          ...data,
        }));
      }
    } catch {
      // Gracefully maintain state with fallback default badges
    }
  }, []);

  useEffect(() => {
    fetchBadgeCounts();
    // Poll every 30s to keep notification counts live and updated in real-time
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
    if (!item.badgeKey) {
      if (item.defaultBadge !== undefined) {
        return { count: item.defaultBadge, tooltip: item.badgeTooltip };
      }
      return {};
    }

    const liveVal = badges[item.badgeKey];
    const finalCount = liveVal !== undefined && liveVal > 0 ? liveVal : item.defaultBadge;

    const isUrgent =
      (item.badgeKey === "consultations" ||
        item.badgeKey === "dispensing" ||
        item.badgeKey === "supportTickets" ||
        item.badgeKey === "lowStock") &&
      (finalCount ?? 0) > 0;

    return {
      count: finalCount && finalCount > 0 ? finalCount : undefined,
      tooltip: item.badgeTooltip,
      isUrgent,
    };
  }

  return (
    <div className="space-y-6">
      <nav className="space-y-6" aria-label="Admin Navigation">
        {sidebarSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {section.title && (
              <p className="px-3 pb-1 text-xs font-semibold text-ink-muted">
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
                      className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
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
                    {user.roles?.[0]?.replace("_", " ") ?? "Admin"}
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
        </div>
      )}
    </div>
  );
}
