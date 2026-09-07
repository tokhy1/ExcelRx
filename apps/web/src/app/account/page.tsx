"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { Badge, Button } from "@excelrx/ui";
import {
  ClipboardList,
  ShoppingBag,
  ShieldCheck,
  ArrowRight,
  Clock,
  CheckCircle2,
  FileHeart,
  AlertCircle,
  Stethoscope,
} from "lucide-react";
import { ORDER_STATUS_LABELS } from "@excelrx/utils/client";

interface Consultation {
  id: string;
  status: string;
  createdAt: string;
  treatment?: { name: string; slug: string };
  doctorNotes?: string | null;
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  total: string;
  createdAt: string;
  items: Array<{ productName: string; quantity: number }>;
}

export default function AccountOverviewPage() {
  return (
    <AuthGuard>
      <AccountOverviewContent />
    </AuthGuard>
  );
}

function AccountOverviewContent() {
  const { user } = useAuth();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [consultRes, orderRes] = await Promise.all([
        apiFetch<{ items: Consultation[] }>("/consultations").catch(() => ({ items: [] })),
        apiFetch<{ items: Order[] }>("/orders").catch(() => ({ items: [] })),
      ]);
      setConsultations(consultRes.items || []);
      setOrders(orderRes.items || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Patient Portal
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
              Welcome, {user.firstName}!
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Manage your confidential doctor consultations, prescriptions, and tracked pharmacy orders.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 self-start sm:self-auto">
            <Link
              href="/treatments"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand shadow-xs hover:bg-accent-brand hover:text-ink-primary transition-all whitespace-nowrap"
            >
              <Stethoscope className="size-4" />
              <span>New Consultation</span>
            </Link>
            <Link
              href="/treatments"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-surface-brand px-6 py-2.5 text-xs font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-all whitespace-nowrap"
            >
              <ShoppingBag className="size-4" />
              <span>Browse Treatments</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-accent-brand/15 text-accent-brand">
            <ClipboardList className="size-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-ink-muted">Consultations</span>
            <p className="text-2xl font-extrabold text-ink-primary mt-0.5">
              {loading ? "..." : consultations.length}
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft/25 text-ink-primary">
            <ShoppingBag className="size-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-ink-muted">Total Orders</span>
            <p className="text-2xl font-extrabold text-ink-primary mt-0.5">
              {loading ? "..." : orders.length}
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <ShieldCheck className="size-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-ink-muted">Identity Status</span>
            <p className="text-sm font-extrabold text-emerald-700 mt-1 flex items-center gap-1">
              <CheckCircle2 className="size-4" /> Verified Adult
            </p>
          </div>
        </div>
      </div>

      {/* Recent Consultations Section */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex items-center justify-between pb-6 border-b border-slate-100 mb-6">
          <div>
            <h2 className="text-lg font-extrabold text-ink-primary">Recent Consultations</h2>
            <p className="text-xs text-ink-muted">Online questionnaires assessed by GMC doctors</p>
          </div>
          <Link
            href="/account/consultations"
            className="text-xs font-bold text-accent-brand hover:underline inline-flex items-center gap-1"
          >
            View All <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-ink-muted">Loading consultations...</div>
        ) : consultations.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {consultations.slice(0, 3).map((c) => (
              <div key={c.id} className="py-4 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-extrabold text-ink-primary">
                    {c.treatment?.name || "Medical Consultation"}
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Submitted on {new Date(c.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-accent-brand/10 text-accent-brand uppercase">
                    {c.status.replace("_", " ")}
                  </span>
                  <Link
                    href={`/account/consultations/${c.id}`}
                    className="p-2 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                  >
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <ClipboardList className="size-10 text-ink-muted mx-auto opacity-40" />
            <p className="text-sm text-ink-secondary">You haven&apos;t started any medical consultations yet.</p>
            <Link
              href="/treatments"
              className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
            >
              Start Your First Consultation
            </Link>
          </div>
        )}
      </div>

      {/* Recent Orders Section */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex items-center justify-between pb-6 border-b border-slate-100 mb-6">
          <div>
            <h2 className="text-lg font-extrabold text-ink-primary">Recent Orders</h2>
            <p className="text-xs text-ink-muted">Pharmacy dispensing and shipping updates</p>
          </div>
          <Link
            href="/account/orders"
            className="text-xs font-bold text-accent-brand hover:underline inline-flex items-center gap-1"
          >
            View All <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-ink-muted">Loading orders...</div>
        ) : orders.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {orders.slice(0, 3).map((o) => {
              const statusCfg = ORDER_STATUS_LABELS[o.status] ?? { label: o.status, color: "bg-slate-100 text-slate-700" };
              return (
                <div key={o.id} className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-ink-primary">{o.orderNumber}</span>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${statusCfg.color}`}>
                        {statusCfg.label}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted mt-1">
                      {o.items?.map((i) => `${i.productName} (x${i.quantity})`).join(", ") || "Pharmacy items"}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-ink-primary block">
                      £{Number(o.total).toFixed(2)}
                    </span>
                    <Link
                      href={`/account/orders/${o.id}`}
                      className="text-xs font-bold text-accent-brand hover:underline inline-flex items-center gap-1 mt-0.5"
                    >
                      Track Order <ArrowRight className="size-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <ShoppingBag className="size-10 text-ink-muted mx-auto opacity-40" />
            <p className="text-sm text-ink-secondary">No pharmacy orders placed yet.</p>
            <Link
              href="/treatments"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-6 py-2.5 text-xs font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-all"
            >
              Browse Treatments
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
