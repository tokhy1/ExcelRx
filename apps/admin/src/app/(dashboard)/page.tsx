"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatDate } from "@/lib/format";

interface DashboardStats {
  ordersToday: number;
  revenueToday: number;
  revenueThisMonth: number;
  totalUsers: number;
  pendingConsultations: number;
  pendingOrders: number;
  dispensingOrders: number;
  lowStockCount: number;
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
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<DashboardStats>("/admin/stats/dashboard")
      .then(setStats)
      .catch((err: unknown) => setError((err as Error).message || "Failed to load dashboard data"))
      .finally(() => setLoading(false));
  }, []);

  const statusColor = (status: string) => {
    const map: Record<string, string> = {
      paid: "bg-green-100 text-green-800",
      payment_pending: "bg-yellow-100 text-yellow-800",
      processing: "bg-blue-100 text-blue-800",
      shipped: "bg-purple-100 text-purple-800",
      delivered: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
      refunded: "bg-gray-200 text-gray-800",
      partially_refunded: "bg-amber-100 text-amber-800",
      payment_failed: "bg-red-100 text-red-800",
    };
    return map[status] || "bg-gray-100 text-gray-800";
  };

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

      {!!stats?.lowStockCount && (
        <Link href="/inventory?stockStatus=low_stock" className="flex items-center justify-between gap-3 mb-6 px-5 py-4 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors">
          <div>
            <p className="text-sm font-semibold text-amber-900">Low stock alert</p>
            <p className="text-sm text-amber-800">{stats.lowStockCount} {stats.lowStockCount === 1 ? "variant is" : "variants are"} at or below their reorder threshold. Review the inventory page.</p>
          </div>
          <span className="text-sm font-bold text-amber-900 whitespace-nowrap">View inventory →</span>
        </Link>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Orders Today</p>
          <p className="text-3xl font-bold text-text-primary mt-1">{stats?.ordersToday ?? 0}</p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Revenue Today</p>
          <p className="text-3xl font-bold text-primary mt-1">£{(stats?.revenueToday ?? 0).toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Revenue This Month</p>
          <p className="text-3xl font-bold text-primary mt-1">£{(stats?.revenueThisMonth ?? 0).toFixed(2)}</p>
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
                  <td className="px-5 py-3 font-medium">£{parseFloat(order.total).toFixed(2)}</td>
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
    </div>
  );
}
