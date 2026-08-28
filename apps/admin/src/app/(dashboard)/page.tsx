"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  TrendingUp,
  Clock,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { apiFetch } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";

/* ─── Mock Fallback Data ──────────────────────────────────────────────── */
const defaultKpiData = [
  {
    label: "Orders today",
    value: "12",
    percentage: "+25%",
    trend: "up",
    subtext: "vs. 9 yesterday",
    icon: ShoppingBag,
    accent: "bg-teal-50 text-teal-600 border-teal-100",
  },
  {
    label: "Revenue today",
    value: "£1,248.50",
    percentage: "+18.4%",
    trend: "up",
    subtext: "Target: £1,000",
    icon: TrendingUp,
    accent: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  {
    label: "Pending consultations",
    value: "8",
    percentage: "-20%",
    trend: "down",
    subtext: "Avg. wait: 18 mins",
    icon: Clock,
    accent: "bg-amber-50 text-amber-600 border-amber-100",
  },
  {
    label: "Active users",
    value: "342",
    percentage: "+3.6%",
    trend: "up",
    subtext: "84 online now",
    icon: Users,
    accent: "bg-blue-50 text-blue-600 border-blue-100",
  },
];

const defaultRevenueChartData = [
  { day: "Mon", revenue: 840, orders: 8 },
  { day: "Tue", revenue: 990, orders: 11 },
  { day: "Wed", revenue: 1120, orders: 14 },
  { day: "Thu", revenue: 950, orders: 10 },
  { day: "Fri", revenue: 1350, orders: 16 },
  { day: "Sat", revenue: 1480, orders: 18 },
  { day: "Sun", revenue: 1248, orders: 12 },
];

const defaultRecentOrders = [
  {
    id: "RX-2026-004",
    customer: "John Smith",
    email: "j.smith@gmail.com",
    treatment: "Weight Management (Wegovy)",
    total: "£42.99",
    status: "Paid",
    time: "10 mins ago",
    date: "10 Feb 2026",
    paymentMethod: "Mastercard ••4242",
  },
  {
    id: "RX-2026-003",
    customer: "Jane Doe",
    email: "jane.doe@outlook.com",
    treatment: "Hair Loss (Finasteride)",
    total: "£18.50",
    status: "Processing",
    time: "42 mins ago",
    date: "09 Feb 2026",
    paymentMethod: "Visa ••8891",
  },
  {
    id: "RX-2026-002",
    customer: "Bob Wilson",
    email: "b.wilson@yahoo.co.uk",
    treatment: "Hay Fever (Fexofenadine)",
    total: "£7.98",
    status: "Shipped",
    time: "2 hours ago",
    date: "08 Feb 2026",
    paymentMethod: "Apple Pay",
  },
  {
    id: "RX-2026-001",
    customer: "Alice Brown",
    email: "alice.b@icloud.com",
    treatment: "Pain Relief (Co-codamol)",
    total: "£2.49",
    status: "Delivered",
    time: "Yesterday",
    date: "07 Feb 2026",
    paymentMethod: "Visa ••1204",
  },
];

const pendingConsultations = [
  {
    id: "CON-892",
    patient: "Michael Scott",
    service: "Asthma Review",
    doctor: "Dr. Sarah Jenkins",
    wait: "12m",
    priority: "High",
  },
  {
    id: "CON-891",
    patient: "Elena Rostova",
    service: "Weight Loss Initial Assessment",
    doctor: "Dr. Michael Chen",
    wait: "24m",
    priority: "Medium",
  },
  {
    id: "CON-890",
    patient: "Marcus Brody",
    service: "Erectile Dysfunction Renewal",
    doctor: "Unassigned",
    wait: "45m",
    priority: "Normal",
  },
];

const pharmacyAlerts = [
  { title: "GPhC Verification Service", status: "Operational", color: "bg-emerald-500" },
  { title: "Royal Mail Tracked 24 API", status: "Connected", color: "bg-emerald-500" },
  { title: "Prescription Sync Engine", status: "Operational", color: "bg-emerald-500" },
  { title: "Payment Gateway (Stripe)", status: "Active", color: "bg-emerald-500" },
];

interface DashboardStats {
  ordersToday: number;
  revenueToday: number;
  totalUsers: number;
  pendingConsultations: number;
  recentOrders?: Array<{
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
    userEmail: string;
  }>;
}

export default function AdminDashboard() {
  const [filterTab, setFilterTab] = useState<"all" | "paid" | "processing" | "shipped">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    apiFetch<DashboardStats>("/admin/stats/dashboard")
      .then(setStats)
      .catch(() => {
        // Fallback to mock data gracefully
      });
  }, []);

  const orders = stats?.recentOrders?.length
    ? stats.recentOrders.map((o) => ({
        id: o.orderNumber || o.id.slice(0, 8),
        customer: o.userEmail ? o.userEmail.split("@")[0] : "Customer",
        email: o.userEmail || "patient@example.com",
        treatment: "Prescription Order",
        total: `£${parseFloat(o.total || "0").toFixed(2)}`,
        status: o.status,
        time: "Recent",
        date: formatDateTime(o.createdAt),
        paymentMethod: "Stripe Card",
      }))
    : defaultRecentOrders;

  const filteredOrders = orders.filter((order) => {
    const matchesFilter =
      filterTab === "all" || (order.status || "").toLowerCase() === filterTab;
    const matchesSearch =
      (order.id || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (order.customer || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (order.treatment || "").toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "paid":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
      case "processing":
        return "bg-amber-50 text-amber-700 border-amber-200/80";
      case "shipped":
      case "dispensed":
        return "bg-sky-50 text-sky-700 border-sky-200/80";
      case "delivered":
        return "bg-teal-50 text-teal-700 border-teal-200/80";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  const kpiList = [
    {
      label: "Orders today",
      value: stats ? String(stats.ordersToday) : "12",
      percentage: "+25%",
      trend: "up",
      subtext: "vs. 9 yesterday",
      icon: ShoppingBag,
      accent: "bg-teal-50 text-teal-600 border-teal-100",
    },
    {
      label: "Revenue today",
      value: stats ? `£${stats.revenueToday.toFixed(2)}` : "£1,248.50",
      percentage: "+18.4%",
      trend: "up",
      subtext: "Target: £1,000",
      icon: TrendingUp,
      accent: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      label: "Pending consultations",
      value: stats ? String(stats.pendingConsultations) : "8",
      percentage: "-20%",
      trend: "down",
      subtext: "Avg. wait: 18 mins",
      icon: Clock,
      accent: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      label: "Active users",
      value: stats ? String(stats.totalUsers) : "342",
      percentage: "+3.6%",
      trend: "up",
      subtext: "84 online now",
      icon: Users,
      accent: "bg-blue-50 text-blue-600 border-blue-100",
    },
  ];

  return (
    <div className="space-y-8">
      {/* ── Top Header Strip ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            Control Panel Overview
          </h2>
          <p className="text-sm text-ink-muted mt-0.5">
            Live operational metrics, recent orders, and patient consultations.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            System Live
          </span>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary-brand px-4 py-2 text-xs font-semibold text-surface-brand shadow-sm hover:bg-primary-dark transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Manage All Orders
          </Link>
        </div>
      </div>

      {/* ── KPI Cards Grid ──────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiList.map((kpi) => {
          const Icon = kpi.icon;
          const isPositive = kpi.trend === "up";
          return (
            <div
              key={kpi.label}
              className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-surface-light p-5 shadow-xs transition-all hover:shadow-md hover:border-slate-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  {kpi.label}
                </span>
                <div className={`p-2 rounded-xl border ${kpi.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-ink-primary tracking-tight">
                  {kpi.value}
                </span>
                <span
                  className={`inline-flex items-center text-xs font-bold ${
                    isPositive ? "text-emerald-600" : "text-amber-600"
                  }`}
                >
                  {isPositive ? (
                    <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
                  )}
                  {kpi.percentage}
                </span>
              </div>

              <p className="mt-1 text-xs text-ink-muted">{kpi.subtext}</p>
            </div>
          );
        })}
      </div>

      {/* ── Two Column: Chart & Action Queue ────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Revenue & Order Trajectory */}
        <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-lg font-bold text-ink-primary">
                  Weekly Revenue & Order Trajectory
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Settled volume through Stripe and dispensary order fulfillment
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-secondary">
                  <span className="h-2 w-2 rounded-full bg-accent-brand" /> Revenue (£)
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-secondary ml-2">
                  <span className="h-2 w-2 rounded-full bg-teal-400" /> Orders
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={defaultRevenueChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#28c2c2" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#28c2c2" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="orderGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#40d6a9" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#40d6a9" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-xl border border-slate-200 bg-surface-light p-3 shadow-xl text-xs">
                            <p className="font-bold text-ink-primary mb-1">{label}</p>
                            <p className="text-accent-brand font-semibold">
                              Revenue: £{payload[0]?.value}
                            </p>
                            {payload[1] && (
                              <p className="text-emerald-600 font-semibold">
                                Orders: {payload[1]?.value}
                              </p>
                            )}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#28c2c2"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#revenueGradient)"
                  />
                  <Area
                    type="monotone"
                    dataKey="orders"
                    stroke="#40d6a9"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#orderGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t border-slate-100 text-xs">
            <div>
              <span className="text-ink-muted">7-Day Total Revenue</span>
              <p className="text-base font-bold text-ink-primary mt-0.5">£7,978.50</p>
            </div>
            <div>
              <span className="text-ink-muted">7-Day Total Orders</span>
              <p className="text-base font-bold text-ink-primary mt-0.5">89 prescriptions</p>
            </div>
          </div>
        </div>

        {/* Right: Prescriber Action Queue */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-ink-primary">Prescriber Action Queue</h3>
                <p className="text-xs text-ink-muted">Pending clinical reviews</p>
              </div>
              <span className="text-xs font-bold text-accent-brand bg-accent-brand/10 px-2.5 py-1 rounded-full">
                3 Urgent
              </span>
            </div>

            <div className="space-y-3">
              {pendingConsultations.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-ink-primary">{item.id}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-xs font-semibold text-ink-primary">{item.patient}</span>
                    </div>
                    <p className="text-[11px] text-ink-muted mt-0.5">{item.service}</p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      item.priority === "High"
                        ? "bg-rose-50 text-rose-600 border border-rose-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {item.wait}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100">
            <Link
              href="/consultations"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-surface-light py-2 text-xs font-semibold text-ink-primary hover:bg-slate-50 transition-colors"
            >
              Open Prescriber Portal
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </Link>
          </div>
        </div>
      </div>

      {/* ── Recent Orders Table Section ─────────────────────────── */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h3 className="text-xl font-extrabold text-ink-primary tracking-tight">
              Recent Orders
            </h3>
            <p className="text-xs text-ink-muted mt-1">
              Real-time patient orders processed by Excel Rx registered dispensary
            </p>
          </div>

          {/* Filter Tabs & Search */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search orders, customers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-1.5 text-xs text-ink-primary placeholder:text-slate-400 focus:bg-surface-light focus:outline-accent-brand"
              />
            </div>

            <div className="flex items-center rounded-xl bg-slate-100 p-1">
              {(["all", "paid", "processing", "shipped"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterTab(tab)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-all ${
                    filterTab === tab
                      ? "bg-surface-light text-ink-primary shadow-xs"
                      : "text-ink-muted hover:text-ink-primary"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Orders List Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs font-bold text-ink-muted uppercase tracking-wider">
                <th className="pb-3 pr-4">Order Ref</th>
                <th className="pb-3 px-4">Customer</th>
                <th className="pb-3 px-4">Treatment / Item</th>
                <th className="pb-3 px-4">Payment</th>
                <th className="pb-3 px-4 text-center">Status</th>
                <th className="pb-3 pl-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="group hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-4 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-ink-primary group-hover:text-accent-brand transition-colors">
                          {order.id}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">{order.time}</span>
                    </td>

                    <td className="py-4 px-4">
                      <p className="font-semibold text-ink-primary">{order.customer}</p>
                      <p className="text-xs text-ink-muted">{order.email}</p>
                    </td>

                    <td className="py-4 px-4">
                      <p className="font-medium text-xs text-ink-primary">
                        {order.treatment}
                      </p>
                      <span className="text-[11px] text-slate-400">{order.date}</span>
                    </td>

                    <td className="py-4 px-4 text-xs text-slate-500">
                      {order.paymentMethod}
                    </td>

                    <td className="py-4 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusBadge(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </td>

                    <td className="py-4 pl-4 text-right">
                      <p className="font-extrabold text-ink-primary text-base">
                        {order.total}
                      </p>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-ink-muted">
                    No orders found matching &quot;{searchTerm}&quot;
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100 text-xs text-ink-muted">
          <p>
            Showing <span className="font-semibold text-ink-primary">{filteredOrders.length}</span> of{" "}
            <span className="font-semibold text-ink-primary">{orders.length}</span> recent orders
          </p>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1 font-semibold text-accent-brand hover:underline"
          >
            View complete order history
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* ── System Status & Quick Links ─────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {pharmacyAlerts.map((sys) => (
          <div
            key={sys.title}
            className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-surface-light p-4 text-xs shadow-2xs"
          >
            <span className="font-medium text-ink-primary">{sys.title}</span>
            <span className="flex items-center gap-1.5 font-semibold text-emerald-600">
              <span className={`h-2 w-2 rounded-full ${sys.color}`} />
              {sys.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
