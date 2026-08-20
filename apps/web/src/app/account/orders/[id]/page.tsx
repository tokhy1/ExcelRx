"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  quantity: number;
  price: string;
}

interface Address {
  id: string;
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  county: string;
  postcode: string;
  country: string;
  isDefault: boolean;
}

interface Payment {
  id: string;
  status: string;
  amount: string;
  stripePaymentIntentId: string | null;
  createdAt: string;
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  total: string;
  discountTotal: string;
  items: OrderItem[];
  shippingAddress: Address | string;
  payment: Payment | null;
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

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = (params as any).id as string;

  return <OrderDetailContent orderId={orderId} />;
}

function OrderDetailContent({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null);

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  const loadOrder = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Order>(`/orders/${orderId}`);
      setOrder(data);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load order");
    } finally {
      setLoading(false);
    }
  };

  const downloadInvoice = async () => {
    try {
      const invoice = await apiFetch(`/orders/${orderId}/invoice`);
      if (invoice?.pdfUrl) {
        window.open(invoice.pdfUrl, "_blank");
      } else {
        throw new Error("Invoice not available");
      }
    } catch (err: unknown) {
      alert(`Failed to download invoice: ${(err as Error).message}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="py-6 lg:py-8">
        <div className="bg-white rounded-2xl shadow-card p-12 text-center">
          <h2 className="font-display text-lg font-bold text-text-primary mb-2">Order not found</h2>
          <p className="text-text-secondary mb-6">{error || "This order does not exist."}</p>
          <Link href="/account/orders" className="btn-primary inline-flex">Back to Orders</Link>
        </div>
      </div>
    );
  }

  const config = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.payment_pending!;

  const shippingAddr: Address | null = typeof order.shippingAddress === "string"
    ? (() => { try { return JSON.parse(order.shippingAddress); } catch { return null; } })()
    : order.shippingAddress;

  return (
    <div className="py-6 lg:py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/account/orders" className="text-sm text-primary hover:underline mb-2 block">← Back to Orders</Link>
          <h1 className="font-display text-2xl font-bold text-text-primary">Order #{order.orderNumber}</h1>
          <p className="text-sm text-text-muted mt-1">
            Placed on {new Date(order.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium ${config.color}`}>
          {config.label}
        </span>
      </div>

      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-text-primary">Order Items</h2>
        </div>
        <div className="divide-y divide-gray-50">
          {order.items.map((item) => (
            <div key={item.id} className="px-5 py-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-text-primary">{item.productName}</p>
                <p className="text-sm text-text-secondary">{item.variantName}</p>
              </div>
              <div className="text-right">
                <p className="font-medium text-text-primary">£{Number(item.price).toFixed(2)}</p>
                <p className="text-sm text-text-muted">Qty: {item.quantity}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="px-5 py-4 bg-surface-warm border-t border-gray-100 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-text-secondary">Subtotal</span>
            <span className="text-text-primary">£{(Number(order.total) - Number(order.discountTotal)).toFixed(2)}</span>
          </div>
          {Number(order.discountTotal) > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-secondary">Discount</span>
              <span className="text-success">-£{Number(order.discountTotal).toFixed(2)}</span>
            </div>
          )}
          <div className="flex items-center justify-between font-bold text-lg pt-2 border-t border-gray-200">
            <span className="text-text-primary">Total</span>
            <span className="text-text-primary">£{Number(order.total).toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-card p-5">
          <h2 className="font-semibold text-text-primary mb-3">Shipping Address</h2>
          {shippingAddr ? (
            <address className="not-italic text-text-secondary space-y-1">
              <p className="font-medium text-text-primary">{shippingAddr.firstName} {shippingAddr.lastName}</p>
              <p>{shippingAddr.addressLine1}</p>
              {shippingAddr.addressLine2 && <p>{shippingAddr.addressLine2}</p>}
              <p>{shippingAddr.city}</p>
              <p>{shippingAddr.county}</p>
              <p>{shippingAddr.postcode}</p>
              <p>{shippingAddr.country}</p>
            </address>
          ) : (
            <p className="text-text-muted text-sm">No shipping address provided</p>
          )}
        </div>

        {order.payment && (
          <div className="bg-white rounded-2xl shadow-card p-5">
            <h2 className="font-semibold text-text-primary mb-3">Payment</h2>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Status</span>
                <span className="text-text-primary capitalize">{order.payment.status}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Amount</span>
                <span className="text-text-primary">£{Number(order.payment.amount).toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">Date</span>
                <span className="text-text-primary">
                  {new Date(order.payment.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <button onClick={downloadInvoice} className="btn-primary flex-1 justify-center">
          Download Invoice
        </button>
        <Link href="/account/orders" className="btn-secondary flex-1 justify-center">
          Back to Orders
        </Link>
      </div>
    </div>
  );
}
