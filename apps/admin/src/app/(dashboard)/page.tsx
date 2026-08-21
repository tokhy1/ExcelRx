"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-store";
import { ORDER_STATUS_COLORS, formatCurrency } from "@excelrx/utils/client";

interface DashboardStats {
  ordersToday: number;
  revenueToday: number;
  revenueThisMonth: number;
  totalUsers: number;
  pendingConsultations: number;
  pendingOrders: number;
  dispensingOrders: number;
  lowStockCount: number;
  openTickets: number;
  urgentTickets: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    total: string;
    createdAt: string;
    userEmail: string;
  }>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const userRoles = user?.roles || [];
  const isSuperAdminOrAdmin = userRoles.some((r) => r === "SuperAdmin" || r === "Admin");
  const isDoctor = userRoles.includes("Doctor");
  const isPharmacist = userRoles.includes("Pharmacist");
  const isSupport = userRoles.includes("Support");

  useEffect(() => {
    apiFetch<DashboardStats>("/admin/stats/dashboard")
      .then(setStats)
      .catch((err: unknown) => setError((err as Error).message || "Failed to load dashboard data"))
      .finally(() => setLoading(false));
  }, []);

  const statusColor = (status: string) => ORDER_STATUS_COLORS[status] || ORDER_STATUS_COLORS.default;

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;

  if (error) return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
      <p className="text-red-800 font-semibold mb-2">Failed to Load Dashboard</p>
      <p className="text-red-600 text-sm mb-4">{error}</p>
      <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Retry</button>
    </div>
  );

  return (
    <div>
      <h2 className="text-2xl font-bold text-text-primary mb-6">Dashboard</h2>

      {!!stats?.lowStockCount && (isSuperAdminOrAdmin || isPharmacist) && (
        <Link href="/inventory?stockStatus=low_stock" className="flex items-center justify-between gap-3 mb-6 px-5 py-4 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors">
          <div>
            <p className="text-sm font-semibold text-amber-900">Low stock alert</p>
            <p className="text-sm text-amber-800">{stats.lowStockCount} {stats.lowStockCount === 1 ? "variant is" : "variants are"} at or below their reorder threshold. Review the inventory page.</p>
          </div>
          <span className="text-sm font-bold text-amber-900 whitespace-nowrap">View inventory →</span>
        </Link>
      )}

      {isSuperAdminOrAdmin && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-white rounded-xl p-5 shadow-card">
              <p className="text-sm text-text-muted">Orders Today</p>
              <p className="text-3xl font-bold text-text-primary mt-1">{stats?.ordersToday ?? 0}</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-card">
              <p className="text-sm text-text-muted">Revenue Today</p>
              <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(stats?.revenueToday ?? 0)}</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-card">
              <p className="text-sm text-text-muted">Revenue This Month</p>
              <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(stats?.revenueThisMonth ?? 0)}</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-card">
              <p className="text-sm text-text-muted">Pending Consultations</p>
              <p className="text-3xl font-bold text-accent mt-1">{stats?.pendingConsultations ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-white rounded-xl p-5 shadow-card">
              <p className="text-sm text-text-muted">Total Users</p>
              <p className="text-2xl font-bold text-text-primary mt-1">{stats?.totalUsers ?? 0}</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-card">
              <p className="text-sm text-text-muted">Pending Orders</p>
              <p className="text-2xl font-bold text-warning mt-1">{stats?.pendingOrders ?? 0}</p>
            </div>
            <div className="bg-white rounded-xl p-5 shadow-card">
              <p className="text-sm text-text-muted">Awaiting Dispensing</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{stats?.dispensingOrders ?? 0}</p>
            </div>
          </div>
        </>
      )}

      {isDoctor && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-xl p-5 shadow-card">
            <p className="text-sm text-text-muted">Pending Consultations</p>
            <p className="text-3xl font-bold text-accent mt-1">{stats?.pendingConsultations ?? 0}</p>
          </div>
          <Link href="/consultations?status=pending" className="bg-white rounded-xl p-5 shadow-card hover:shadow-md transition-shadow">
            <p className="text-sm text-text-muted">Awaiting Review</p>
            <p className="text-3xl font-bold text-warning mt-1">{stats?.pendingConsultations ?? 0}</p>
            <p className="text-xs text-primary mt-2">Review consultations →</p>
          </Link>
          <Link href="/consultations?status=info_required" className="bg-white rounded-xl p-5 shadow-card hover:shadow-md transition-shadow">
            <p className="text-sm text-text-muted">Info Required</p>
            <p className="text-3xl font-bold text-blue-600 mt-1">—</p>
            <p className="text-xs text-primary mt-2">View flagged →</p>
          </Link>
        </div>
      )}

      {isPharmacist && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <Link href="/pharmacy" className="bg-white rounded-xl p-5 shadow-card hover:shadow-md transition-shadow">
            <p className="text-sm text-text-muted">Prescriptions to Dispense</p>
            <p className="text-3xl font-bold text-blue-600 mt-1">{stats?.dispensingOrders ?? 0}</p>
            <p className="text-xs text-primary mt-2">Open pharmacy queue →</p>
          </Link>
          <div className="bg-white rounded-xl p-5 shadow-card">
            <p className="text-sm text-text-muted">Low Stock Items</p>
            <p className="text-3xl font-bold text-amber-600 mt-1">{stats?.lowStockCount ?? 0}</p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-card">
            <p className="text-sm text-text-muted">Pending Orders</p>
            <p className="text-2xl font-bold text-warning mt-1">{stats?.pendingOrders ?? 0}</p>
          </div>
        </div>
      )}

      {isSupport && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <Link href="/support-tickets?status=open" className="bg-white rounded-xl p-5 shadow-card hover:shadow-md transition-shadow">
            <p className="text-sm text-text-muted">Open Tickets</p>
            <span className="text-3xl font-bold text-primary mt-1">{stats?.openTickets ?? 0}</span>
            <p className="text-xs text-primary mt-2">View open tickets →</p>
          </Link>
          <Link href="/support-tickets?priority=urgent" className="bg-white rounded-xl p-5 shadow-card hover:shadow-md transition-shadow">
            <p className="text-sm text-text-muted">Urgent Tickets</p>
            <span className="text-3xl font-bold text-error mt-1">{stats?.urgentTickets ?? 0}</span>
            <p className="text-xs text-primary mt-2">View urgent →</p>
          </Link>
        </div>
      )}

      {isSuperAdminOrAdmin && (
        <div className="bg-white rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-lg font-semibold text-text-primary">Recent Orders</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-text-muted text-xs uppercase">
                <tr>
                  <th className="text-left px-5 py-3">Order #</th>
                  <th className="text-left px-5 py-3">Customer</th>
                  <th className="text-left px-5 py-3">Total</th>
                  <th className="text-left px-5 py-3">Status</th>
                  <th className="text-left px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {stats?.recentOrders?.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3">
                      <Link href={`/orders/${order.id}`} className="text-primary hover:underline font-mono text-xs">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-text-secondary">{order.userEmail}</td>
                    <td className="px-5 py-3 font-medium">{formatCurrency(order.total)}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-text-muted text-xs">
                      {new Date(order.createdAt).toLocaleDateString("en-GB")}
                    </td>
                  </tr>
                ))}
                {(!stats?.recentOrders || stats.recentOrders.length === 0) && (
                  <tr><td colSpan={5} className="px-5 py-8 text-center text-text-muted">No orders yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
