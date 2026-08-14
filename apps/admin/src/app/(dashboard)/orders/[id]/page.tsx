"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

interface OrderDetail {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  subtotal: string;
  shippingFee: string;
  discountTotal: string;
  vatTotal: string;
  total: string;
  currency: string;
  shippingAddress: string;
  billingAddress: string;
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    variantName: string;
    quantity: number;
    unitPrice: string;
    totalPrice: string;
    isPrescriptionOnly: number;
  }>;
  history: Array<{
    id: string;
    fromStatus: string;
    toStatus: string;
    note: string;
    createdAt: string;
  }>;
  payment: { id: string; stripePaymentIntentId: string; amount: string; status: string } | null;
  invoice: { id: string; invoiceNumber: string; pdfUrl: string } | null;
  refund: { id: string; stripeRefundId: string; amount: string; reason: string } | null;
  user: { id: string; email: string; firstName: string; lastName: string } | null;
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ["awaiting_review", "cancelled"],
  awaiting_review: ["approved", "rejected"],
  approved: ["payment_pending"],
  payment_pending: ["paid", "cancelled", "payment_failed"],
  payment_failed: ["payment_pending", "cancelled"],
  paid: ["processing", "refunded"],
  processing: ["dispensed", "refunded"],
  dispensed: ["shipped"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
  rejected: [],
  refunded: [],
};

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refunding, setRefunding] = useState(false);
  const [message, setMessage] = useState("");

  const fetchOrder = () => {
    apiFetch<OrderDetail>(`/admin/orders/${params.id}`)
      .then(setOrder)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchOrder(); }, [params.id]);

  async function updateStatus(newStatus: string) {
    setUpdating(true);
    setMessage("");
    try {
      await apiFetch(`/orders/${params.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setMessage(`Status updated to "${newStatus}"`);
      fetchOrder();
    } catch (err: any) {
      setMessage(err.message || "Failed to update status");
    } finally {
      setUpdating(false);
    }
  }

  async function issueRefund() {
    if (!refundAmount || parseFloat(refundAmount) <= 0) {
      setMessage("Please enter a valid refund amount");
      return;
    }
    if (!order?.payment) {
      setMessage("No payment found for this order");
      return;
    }
    setRefunding(true);
    setMessage("");
    try {
      await apiFetch(`/payments/refund/${params.id}`, {
        method: "POST",
        body: JSON.stringify({
          amount: parseFloat(refundAmount),
          reason: refundReason || "Refund requested",
        }),
      });
      setMessage("Refund issued successfully");
      setRefundAmount("");
      setRefundReason("");
      fetchOrder();
    } catch (err: any) {
      setMessage(err.message || "Failed to issue refund");
    } finally {
      setRefunding(false);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!order) return <div className="text-center py-12 text-text-muted">Order not found</div>;

  const transitions = VALID_TRANSITIONS[order.status] || [];

  return (
    <div>
      <button onClick={() => router.back()} className="text-sm text-primary hover:underline mb-4 inline-block">&larr; Back to Orders</button>
      <h2 className="text-2xl font-bold text-text-primary mb-1">Order #{order.orderNumber}</h2>
      <p className="text-sm text-text-muted mb-6">{new Date(order.createdAt).toLocaleString("en-GB")}</p>

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.includes("Failed") ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-base font-semibold text-text-primary mb-4">Order Items</h3>
            <table className="w-full text-sm">
              <thead className="text-text-muted text-xs uppercase">
                <tr>
                  <th className="text-left pb-3">Product</th>
                  <th className="text-left pb-3">Variant</th>
                  <th className="text-center pb-3">Qty</th>
                  <th className="text-right pb-3">Price</th>
                  <th className="text-right pb-3">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 font-medium">{item.productName}{item.isPrescriptionOnly ? <span className="ml-1 text-xs text-accent">(POM)</span> : ""}</td>
                    <td className="py-3 text-text-secondary">{item.variantName}</td>
                    <td className="py-3 text-center">{item.quantity}</td>
                    <td className="py-3 text-right">£{parseFloat(item.unitPrice).toFixed(2)}</td>
                    <td className="py-3 text-right font-medium">£{parseFloat(item.totalPrice).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-gray-100">
                <tr><td colSpan={3} /><td className="text-right pt-3 text-text-muted text-sm">Subtotal</td><td className="text-right pt-3 text-sm font-medium">£{parseFloat(order.subtotal).toFixed(2)}</td></tr>
                <tr><td colSpan={3} /><td className="text-right pt-1 text-text-muted text-sm">VAT</td><td className="text-right pt-1 text-sm font-medium">£{parseFloat(order.vatTotal).toFixed(2)}</td></tr>
                <tr><td colSpan={3} /><td className="text-right pt-1 text-text-muted text-sm">Shipping</td><td className="text-right pt-1 text-sm font-medium">£{parseFloat(order.shippingFee).toFixed(2)}</td></tr>
                {parseFloat(order.discountTotal) > 0 && (
                  <tr><td colSpan={3} /><td className="text-right pt-1 text-success text-sm">Discount</td><td className="text-right pt-1 text-sm font-medium text-success">-£{parseFloat(order.discountTotal).toFixed(2)}</td></tr>
                )}
                <tr><td colSpan={3} /><td className="text-right pt-2 text-text-primary font-semibold">Total</td><td className="text-right pt-2 text-lg font-bold text-primary">£{parseFloat(order.total).toFixed(2)}</td></tr>
              </tfoot>
            </table>
          </div>

          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-base font-semibold text-text-primary mb-4">Status History</h3>
            <div className="space-y-2 text-sm">
              {order.history.map((h) => (
                <div key={h.id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                  <span className="text-xs text-text-muted w-32">{new Date(h.createdAt).toLocaleString("en-GB")}</span>
                  <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-700">{h.fromStatus || "start"}</span>
                  <span className="text-text-muted">&rarr;</span>
                  <span className="px-2 py-0.5 text-xs rounded-full bg-primary/10 text-primary font-medium">{h.toStatus}</span>
                  {h.note && <span className="text-text-muted text-xs">{h.note}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-base font-semibold text-text-primary mb-3">Status</h3>
            <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
              order.status === "paid" ? "bg-green-100 text-green-800" :
              order.status === "payment_pending" ? "bg-yellow-100 text-yellow-800" :
              order.status === "processing" ? "bg-blue-100 text-blue-800" :
              order.status === "refunded" ? "bg-gray-200 text-gray-800" :
              "bg-gray-100 text-gray-800"
            }`}>
              {order.status}
            </span>
            {transitions.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-text-muted uppercase font-semibold">Update Status</p>
                {transitions.map((t) => (
                  <button
                    key={t}
                    onClick={() => updateStatus(t)}
                    disabled={updating}
                    className="w-full text-left px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
                  >
                    Move to <span className="font-semibold text-primary">{t}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {order.payment && (
            <div className="bg-white rounded-xl shadow-card p-5">
              <h3 className="text-base font-semibold text-text-primary mb-3">Payment</h3>
              <div className="text-sm space-y-1">
                <p><span className="text-text-muted">Status:</span> <span className="font-medium">{order.payment.status}</span></p>
                <p><span className="text-text-muted">Amount:</span> <span className="font-medium">£{parseFloat(order.payment.amount).toFixed(2)}</span></p>
                <p className="text-xs text-text-muted truncate">ID: {order.payment.stripePaymentIntentId}</p>
              </div>

              {order.refund && (
                <div className="mt-3 pt-3 border-t border-gray-100 text-sm space-y-1">
                  <p className="font-semibold text-warning">Refunded</p>
                  <p><span className="text-text-muted">Amount:</span> £{parseFloat(order.refund.amount).toFixed(2)}</p>
                  <p><span className="text-text-muted">Reason:</span> {order.refund.reason}</p>
                </div>
              )}

              {!order.refund && order.payment.status === "succeeded" && (
                <div className="mt-4 pt-3 border-t border-gray-100">
                  <p className="text-xs text-text-muted uppercase font-semibold mb-2">Issue Refund</p>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={order.payment.amount}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    placeholder={`Max £${parseFloat(order.payment.amount).toFixed(2)}`}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg mb-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Reason (optional)"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg mb-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    onClick={issueRefund}
                    disabled={refunding}
                    className="w-full py-2 bg-warning text-white text-sm font-semibold rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50"
                  >
                    {refunding ? "Processing..." : "Issue Refund"}
                  </button>
                </div>
              )}
            </div>
          )}

          {order.invoice && (
            <div className="bg-white rounded-xl shadow-card p-5">
              <h3 className="text-base font-semibold text-text-primary mb-3">Invoice</h3>
              <p className="text-sm text-text-muted">{order.invoice.invoiceNumber}</p>
              {order.invoice.pdfUrl && (
                <a
                  href={order.invoice.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-2 px-3 py-1.5 bg-primary/10 text-primary text-sm rounded-lg hover:bg-primary/20 transition-colors"
                >
                  Download PDF
                </a>
              )}
            </div>
          )}

          {order.user && (
            <div className="bg-white rounded-xl shadow-card p-5">
              <h3 className="text-base font-semibold text-text-primary mb-3">Customer</h3>
              <div className="text-sm space-y-1">
                <p className="font-medium">{order.user.firstName} {order.user.lastName}</p>
                <p className="text-text-muted">{order.user.email}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
