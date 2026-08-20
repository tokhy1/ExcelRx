"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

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

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  payment_pending: { label: "Payment Pending", color: "bg-warning/10 text-warning" },
  paid: { label: "Paid", color: "bg-success/10 text-success" },
  processing: { label: "Processing", color: "bg-primary/10 text-primary" },
  dispensed: { label: "Dispensed", color: "bg-primary/10 text-primary" },
  shipped: { label: "Shipped", color: "bg-secondary/10 text-secondary-dark" },
  delivered: { label: "Delivered", color: "bg-success/10 text-success" },
  completed: { label: "Completed", color: "bg-success/10 text-success" },
  cancelled: { label: "Cancelled", color: "bg-error/10 text-error" },
  refunded: { label: "Refunded", color: "bg-error/10 text-error" },
  rejected: { label: "Rejected", color: "bg-error/10 text-error" },
};

export default function OrdersPage() {
  return <OrdersContent />;
}

function OrdersContent() {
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
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6 lg:py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl font-bold text-text-primary">My Orders</h1>
      </div>

      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>
      )}

      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-card p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-primary/5 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h2 className="font-display text-lg font-bold text-text-primary mb-2">No orders yet</h2>
          <p className="text-text-secondary mb-6">Browse our treatments to place your first order.</p>
          <Link href="/treatments" className="btn-primary inline-flex">Browse Treatments</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const config = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.payment_pending!;
            return (
              <div key={order.id} className="bg-white rounded-2xl shadow-card p-5 hover:shadow-card-hover transition-shadow">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${config.color}`}>
                        {config.label}
                      </span>
                      <span className="text-xs text-text-muted">
                        {new Date(order.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>
                    <p className="text-sm text-text-secondary">
                      Order #{order.orderNumber} — {order.items.length} item{order.items.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-display font-bold text-lg text-text-primary">£{Number(order.total).toFixed(2)}</span>
                    <Link
                      href={`/account/orders/${order.id}`}
                      className="text-sm text-primary hover:underline font-medium"
                    >
                      View Details →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
