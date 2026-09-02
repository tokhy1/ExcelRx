"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { formatDateTime } from "@/lib/format";
import {
  Activity,
  Server,
  Database,
  Cpu,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  Users,
  ShoppingBag,
  Package,
} from "lucide-react";

interface Health {
  status: string;
  timestamp: string;
  database: string;
  service: string;
  version: string;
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

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  return (
    <AuthGuard requiredRoles={["SuperAdmin", "Admin"]}>
      <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
            System & Infrastructure Health
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Real-time telemetry, database heartbeat, and microservice status
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs disabled:opacity-50"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Polling Services..." : "Refresh Status"}</span>
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
          <AlertCircle className="size-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Core API Service */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider">
              API Core Node
            </span>
            <div className="flex size-9 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand">
              <Server className="size-4" />
            </div>
          </div>
          <div className="text-lg font-extrabold text-ink-primary">{health?.service ?? "api-v1"}</div>
          <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-bold">
            <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Operational (NestJS 11)</span>
          </div>
        </div>

        {/* Engine Version */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider">
              Release Build
            </span>
            <div className="flex size-9 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand">
              <Cpu className="size-4" />
            </div>
          </div>
          <div className="text-lg font-extrabold font-mono text-ink-primary">
            v{health?.version ?? "1.0.0"}
          </div>
          <p className="text-xs text-ink-muted">Docker Node 22 Alpine</p>
        </div>

        {/* Database */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider">
              PostgreSQL DB
            </span>
            <div className="flex size-9 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand">
              <Database className="size-4" />
            </div>
          </div>
          <div className="text-lg font-extrabold text-ink-primary">Drizzle ORM</div>
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${
                health?.database === "healthy"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              {health?.database ?? "Connected"}
            </span>
          </div>
        </div>

        {/* Overall Status */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink-muted uppercase tracking-wider">
              Cluster Health
            </span>
            <div className="flex size-9 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand">
              <Activity className="size-4" />
            </div>
          </div>
          <div className="text-lg font-extrabold text-ink-primary">
            {health?.status === "ok" ? "All Systems Nominal" : "Degraded"}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Clock className="size-3 text-accent-brand" />
            <span>
              {health?.timestamp ? formatDateTime(health.timestamp) : "Live"}
            </span>
          </div>
        </div>
      </div>

      {/* Database Entity Counts */}
      {health?.counts && (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Layers className="size-4 text-accent-brand" />
            <h3 className="text-sm font-extrabold text-ink-primary uppercase tracking-wider">
              Live Database Records Overview
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand">
                <Users className="size-6" />
              </div>
              <div>
                <p className="text-2xl font-extrabold text-ink-primary">{health.counts.users ?? 0}</p>
                <p className="text-xs font-bold text-ink-muted uppercase">Registered Users</p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand">
                <ShoppingBag className="size-6" />
              </div>
              <div>
                <p className="text-2xl font-extrabold text-ink-primary">{health.counts.orders ?? 0}</p>
                <p className="text-xs font-bold text-ink-muted uppercase">Processed Orders</p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-brand text-accent-brand">
                <Package className="size-6" />
              </div>
              <div>
                <p className="text-2xl font-extrabold text-ink-primary">{health.counts.products ?? 0}</p>
                <p className="text-xs font-bold text-ink-muted uppercase">Catalog Products</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </AuthGuard>
  );
}
