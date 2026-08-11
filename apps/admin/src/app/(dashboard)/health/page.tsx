"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface Health {
  status: string; timestamp: string; database: string; service: string; version: string;
  counts: { users: number; orders: number; products: number };
}

export default function HealthPage() {
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<Health>("/admin/health")
      .then(setHealth)
      .catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">System Health</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Service</p>
          <p className="text-lg font-bold text-primary mt-1">{health?.service}</p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Version</p>
          <p className="text-lg font-bold mt-1">{health?.version}</p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Database</p>
          <span className={`inline-block mt-1 px-3 py-1 rounded-full text-sm font-medium ${health?.database === "healthy" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>{health?.database}</span>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Overall</p>
          <span className={`inline-block mt-1 px-3 py-1 rounded-full text-sm font-medium ${health?.status === "ok" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>{health?.status}</span>
        </div>
      </div>
      {health && (
        <div className="bg-white rounded-xl shadow-card p-5">
          <h3 className="font-semibold mb-3">Data Counts</h3>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div><p className="text-3xl font-bold text-primary">{health.counts.users}</p><p className="text-sm text-text-muted">Users</p></div>
            <div><p className="text-3xl font-bold text-primary">{health.counts.orders}</p><p className="text-sm text-text-muted">Orders</p></div>
            <div><p className="text-3xl font-bold text-primary">{health.counts.products}</p><p className="text-sm text-text-muted">Products</p></div>
          </div>
        </div>
      )}
    </div>
  );
}
