"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { VALID_ORDER_TRANSITIONS, ORDER_STATUS_COLORS, formatCurrency } from "@excelrx/utils/client";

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
  metadata?: string | null;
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



export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refunding, setRefunding] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({ text: "", type: "success" });
  
  // Editable fields state
  const [shippingAddress, setShippingAddress] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [savingMetadata, setSavingMetadata] = useState(false);

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    variant: "danger" | "warning" | "primary";
    confirmLabel: string;
    onConfirm: () => void;
  }>({ open: false, title: "", message: "", variant: "primary", confirmLabel: "Confirm", onConfirm: () => {} });

  const loadOrder = () => {
    apiFetch<OrderDetail>(`/admin/orders/${params.id}`)
      .then((data) => {
        setOrder(data);
        setShippingAddress(data.shippingAddress || "");
        if (data.metadata) {
          try {
            const meta = JSON.parse(data.metadata);
            setAdminNotes(meta.adminNotes || "");
            setTrackingNumber(meta.trackingNumber || "");
            setTrackingUrl(meta.trackingUrl || "");
          } catch (_e) {
            void _e;
          }
        }
      })
      .catch((err: unknown) => setMessage({ text: (err as Error).message || "Failed to load order", type: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadOrder(); }, [params.id]);

  async function updateStatus(newStatus: string) {
    setUpdating(true);
    setMessage({ text: "", type: "success" });
    try {
      await apiFetch(`/orders/${params.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setMessage({ text: `Status updated to "${newStatus}"`, type: "success" });
      loadOrder();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update status", type: "error" });
    } finally {
      setUpdating(false);
    }
  }

  function confirmStatusChange(newStatus: string) {
    setConfirmDialog({
      open: true,
      title: `Update Status to "${newStatus}"?`,
      message: `This will change the order status from "${order?.status}" to "${newStatus}". This action may not be reversible.`,
      variant: ["cancelled", "rejected", "refunded"].includes(newStatus) ? "danger" : "primary",
      confirmLabel: `Move to ${newStatus}`,
      onConfirm: () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        updateStatus(newStatus);
      },
    });
  }

  async function issueRefund() {
    const amt = parseFloat(refundAmount);
    if (isNaN(amt) || amt <= 0) {
      setMessage({ text: "Please enter a valid refund amount", type: "error" });
      return;
    }
    if (!order?.payment) {
      setMessage({ text: "No payment found for this order", type: "error" });
      return;
    }
    const maxRefund = parseFloat(order.payment.amount);
    if (isNaN(maxRefund) || amt > maxRefund) {
      setMessage({ text: `Refund amount cannot exceed ${formatCurrency(order.payment.amount, order.currency)}`, type: "error" });
      return;
    }

    // Issue #8: Confirmation dialog before refund
    setConfirmDialog({
      open: true,
      title: "Confirm Refund",
      message: `Are you sure you want to issue a refund of £${amt.toFixed(2)}? This action cannot be undone.`,
      variant: "warning",
      confirmLabel: `Refund £${amt.toFixed(2)}`,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        setRefunding(true);
        setMessage({ text: "", type: "success" });
        try {
          await apiFetch(`/payments/refund/${params.id}`, {
            method: "POST",
            body: JSON.stringify({
              amount: amt,
              reason: refundReason || "Refund requested",
            }),
          });
          setMessage({ text: "Refund issued successfully", type: "success" });
          setRefundAmount("");
          setRefundReason("");
          loadOrder();
        } catch (err: unknown) {
          setMessage({ text: (err as Error).message || "Failed to issue refund", type: "error" });
        } finally {
          setRefunding(false);
        }
      },
    });
  }

  async function saveOrderMetadata() {
    setSavingMetadata(true);
    setMessage({ text: "", type: "success" });
    try {
      await apiFetch(`/orders/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          shippingAddress,
          metadata: { adminNotes, trackingNumber, trackingUrl }
        }),
      });
      setMessage({ text: "Order details updated successfully", type: "success" });
      loadOrder();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update order details", type: "error" });
    } finally {
      setSavingMetadata(false);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>;
  if (!order) return <div className="text-center py-12 text-text-muted">Order not found</div>;

  const transitions = VALID_ORDER_TRANSITIONS[order.status] || [];

  return (
    <div>
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
        <div>
          <button onClick={() => router.back()} className="text-sm text-primary hover:underline mb-4 inline-block print:hidden">&larr; Back to Orders</button>
          <h2 className="text-2xl font-bold text-text-primary mb-1">Order #{order.orderNumber}</h2>
          <p className="text-sm text-text-muted">{new Date(order.createdAt).toLocaleString("en-GB")}</p>
        </div>
        <button 
          onClick={() => window.print()}
          className="mt-4 sm:mt-0 print:hidden px-4 py-2 bg-gray-100 text-gray-700 text-sm font-semibold rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
          Print Packing Slip
        </button>
      </div>

      {message.text && (
        <div className={`px-4 py-3 rounded-lg text-sm mb-4 ${message.type === "error" ? "bg-red-50 text-error border border-red-200" : "bg-green-50 text-success border border-green-200"}`}>
          {message.text}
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
                    <td className="py-3 text-right">{formatCurrency(item.unitPrice, order.currency)}</td>
                    <td className="py-3 text-right font-medium">{formatCurrency(item.totalPrice, order.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-gray-100">
                <tr><td colSpan={3} /><td className="text-right pt-3 text-text-muted text-sm">Subtotal</td><td className="text-right pt-3 text-sm font-medium">{formatCurrency(order.subtotal, order.currency)}</td></tr>
                <tr><td colSpan={3} /><td className="text-right pt-1 text-text-muted text-sm">VAT</td><td className="text-right pt-1 text-sm font-medium">{formatCurrency(order.vatTotal, order.currency)}</td></tr>
                <tr><td colSpan={3} /><td className="text-right pt-1 text-text-muted text-sm">Shipping</td><td className="text-right pt-1 text-sm font-medium">{formatCurrency(order.shippingFee, order.currency)}</td></tr>
                {parseFloat(order.discountTotal) > 0 && (
                  <tr><td colSpan={3} /><td className="text-right pt-1 text-success text-sm">Discount</td><td className="text-right pt-1 text-sm font-medium text-success">-{formatCurrency(order.discountTotal, order.currency)}</td></tr>
                )}
                <tr><td colSpan={3} /><td className="text-right pt-2 text-text-primary font-semibold">Total</td><td className="text-right pt-2 text-lg font-bold text-primary">{formatCurrency(order.total, order.currency)}</td></tr>
              </tfoot>
            </table>
          </div>

          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-base font-semibold text-text-primary mb-4">Status History</h3>
            {order.history.length === 0 ? (
              <p className="text-sm text-text-muted py-4 text-center">No status history available</p>
            ) : (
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
            )}
          </div>
          
          {/* Order Metadata and Address Editing */}
          <div className="bg-white rounded-xl shadow-card p-5 print:hidden">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-text-primary">Order Management Details</h3>
              <button 
                onClick={saveOrderMetadata}
                disabled={savingMetadata}
                className="px-3 py-1.5 bg-primary text-white text-sm rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50"
              >
                {savingMetadata ? "Saving..." : "Save Details"}
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Shipping Address</label>
                  <textarea 
                    value={shippingAddress}
                    onChange={e => setShippingAddress(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm min-h-[100px] focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    placeholder="Enter full shipping address..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Admin Notes</label>
                  <textarea 
                    value={adminNotes}
                    onChange={e => setAdminNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm min-h-[80px] focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    placeholder="Internal notes (not visible to customer)..."
                  />
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tracking Number</label>
                  <input 
                    type="text"
                    value={trackingNumber}
                    onChange={e => setTrackingNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    placeholder="e.g. 1Z9999999999999999"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tracking URL</label>
                  <input 
                    type="url"
                    value={trackingUrl}
                    onChange={e => setTrackingUrl(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    placeholder="https://tracker.provider.com/..."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-base font-semibold text-text-primary mb-3">Status</h3>
            <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium print:border print:border-gray-300 print:text-black ${
              ORDER_STATUS_COLORS[order.status] || ORDER_STATUS_COLORS.default
            }`}>
              {order.status.replace(/_/g, " ")}
            </span>
            {transitions.length > 0 && (
              <div className="mt-4 space-y-2 print:hidden">
                <p className="text-xs text-text-muted uppercase font-semibold">Update Status</p>
                {transitions.map((t) => (
                  <button
                    key={t}
                    onClick={() => confirmStatusChange(t)}
                    disabled={updating}
                    className="w-full text-left px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
                  >
                    Move to <span className="font-semibold text-primary">{t.replace(/_/g, " ")}</span>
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
                <p><span className="text-text-muted">Amount:</span> <span className="font-medium">{formatCurrency(order.payment.amount, order.currency)}</span></p>
                <p className="text-xs text-text-muted truncate">ID: {order.payment.stripePaymentIntentId}</p>
              </div>

              {order.refund && (
                <div className="mt-3 pt-3 border-t border-gray-100 text-sm space-y-1">
                  <p className="font-semibold text-warning">Refunded</p>
                  <p><span className="text-text-muted">Amount:</span> {formatCurrency(order.refund.amount, order.currency)}</p>
                  <p><span className="text-text-muted">Reason:</span> {order.refund.reason}</p>
                </div>
              )}

              {(order.status === "paid" || order.status === "processing" || order.status === "partially_refunded") && order.payment.status === "succeeded" && (
                <div className="mt-4 pt-3 border-t border-gray-100">
                  <p className="text-xs text-text-muted uppercase font-semibold mb-2">Issue Refund</p>
                  <label htmlFor="refund-amount" className="sr-only">Refund Amount</label>
                  <input
                    id="refund-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={order.payment.amount}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    placeholder={`Max £${parseFloat(order.payment.amount).toFixed(2)}`}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg mb-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <label htmlFor="refund-reason" className="sr-only">Refund Reason</label>
                  <input
                    id="refund-reason"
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
            <div className="bg-white rounded-xl shadow-card p-5 print:hidden">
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
