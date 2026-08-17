"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";

interface Health {
  status: string; timestamp: string; database: string; service: string; version: string;
  counts?: { users: number; orders: number; products: number };
}

export default function HealthPage() {
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(() => {
    setLoading(true);
    setError("");
    apiFetch<Health>("/admin/health")
      .then(setHealth)
      .catch((err: unknown) => setError((err as Error).message || "Failed to fetch health status"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Auto-refresh every 30 seconds (#115)
  useEffect(() => {
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  if (loading && !health) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" aria-label="Loading health data" role="status" /></div>;

  if (error && !health) return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
      <p className="text-red-800 font-semibold mb-2">Failed to Load Health Status</p>
      <p className="text-red-600 text-sm mb-4">{error}</p>
      <button onClick={loadData} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light transition-colors">Retry</button>
    </div>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">System Health</h2>
        <button onClick={loadData} disabled={loading} className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors">
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg text-sm mb-4 bg-red-50 text-error border border-red-200" role="alert">
          {error}
          <button onClick={() => setError("")} className="float-right text-xs hover:underline">✕</button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Service</p>
          <p className="text-lg font-bold text-primary mt-1">{health?.service ?? "—"}</p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Version</p>
          <p className="text-lg font-bold mt-1">{health?.version ?? "—"}</p>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Database</p>
          <span className={`inline-block mt-1 px-3 py-1 rounded-full text-sm font-medium ${health?.database === "healthy" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>{health?.database ?? "unknown"}</span>
        </div>
        <div className="bg-white rounded-xl p-5 shadow-card">
          <p className="text-sm text-text-muted">Overall</p>
          <span className={`inline-block mt-1 px-3 py-1 rounded-full text-sm font-medium ${health?.status === "ok" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>{health?.status ?? "unknown"}</span>
        </div>
      </div>

      {/* Timestamp (#111) */}
      {health?.timestamp && (
        <p className="text-xs text-text-muted mb-6">Last checked: {new Date(health.timestamp).toLocaleString("en-GB")}</p>
      )}

      {health?.counts && (
        <div className="bg-white rounded-xl shadow-card p-5">
          <h3 className="font-semibold mb-3">Data Counts</h3>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div><p className="text-3xl font-bold text-primary">{health.counts.users ?? 0}</p><p className="text-sm text-text-muted">Users</p></div>
            <div><p className="text-3xl font-bold text-primary">{health.counts.orders ?? 0}</p><p className="text-sm text-text-muted">Orders</p></div>
            <div><p className="text-3xl font-bold text-primary">{health.counts.products ?? 0}</p><p className="text-sm text-text-muted">Products</p></div>
          </div>
        </div>
      )}
    </div>
  );
}
