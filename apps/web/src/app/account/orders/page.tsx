"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { ORDER_STATUS_LABELS } from "@excelrx/utils/client";
import { Button } from "@excelrx/ui";
import { ShoppingBag, ArrowRight, AlertCircle, Package, Truck } from "lucide-react";

interface OrderItem {
  id: string;
  productName: string;
  variantName: string;
  quantity: number;
  price: string;
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  total: string;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export default function AccountOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<{ items: Order[]; total: number }>("/orders");
      setOrders(data?.items || []);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Order History
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
              Dispatched Orders
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Track fulfillment status, courier dispatch, and view invoice summaries.
            </p>
          </div>
          <Link
            href="/treatments"
            className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all self-start sm:self-auto"
          >
            <ShoppingBag className="size-4" />
            <span>Browse Treatments</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center space-y-4 shadow-sm">
          <Package className="size-12 text-ink-muted mx-auto opacity-40" />
          <h2 className="text-xl font-extrabold text-ink-primary">No orders placed yet</h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            Browse our pharmacy medicines or start a consultation to place your first prescription order.
          </p>
          <Link
            href="/treatments"
            className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-7 py-3 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
          >
            <span>Browse Treatments</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const config = ORDER_STATUS_LABELS[o.status] ?? {
              label: o.status,
              color: "bg-slate-100 text-slate-700",
            };
            return (
              <div
                key={o.id}
                className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm hover:border-accent-brand hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-extrabold text-ink-primary">
                      {o.orderNumber}
                    </span>
                    <span className={`text-[11px] font-bold px-3 py-0.5 rounded-full ${config.color}`}>
                      {config.label}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">
                    Ordered {new Date(o.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                  <p className="text-xs text-ink-secondary truncate">
                    {o.items?.map((item) => `${item.productName} (${item.variantName}) x${item.quantity}`).join(", ") || "Pharmacy items"}
                  </p>
                </div>

                <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-0 pt-4 sm:pt-0 border-slate-100">
                  <div className="text-left sm:text-right">
                    <span className="text-xs text-ink-muted block">Total Paid</span>
                    <span className="text-lg font-extrabold text-ink-primary">
                      £{Number(o.total).toFixed(2)}
                    </span>
                  </div>
                  <Link
                    href={`/account/orders/${o.id}`}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-surface-brand border border-slate-200 text-xs font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-all"
                  >
                    <span>Track Order</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
