"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { VALID_ORDER_TRANSITIONS, formatCurrency } from "@excelrx/utils/client";
import {
  ArrowLeft,
  Printer,
  ShoppingBag,
  Clock,
  User,
  MapPin,
  CreditCard,
  FileText,
  Truck,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Pill,
} from "lucide-react";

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
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" }>({
    text: "",
    type: "success",
  });

  // Editable fields state
  const [shippingAddress, setShippingAddress] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [savingMetadata, setSavingMetadata] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    variant: "danger" | "warning" | "primary";
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: "",
    message: "",
    variant: "primary",
    confirmLabel: "Confirm",
    onConfirm: () => {},
  });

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
      .catch((err: unknown) =>
        setMessage({ text: (err as Error).message || "Failed to load order", type: "error" })
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrder();
  }, [params.id]);

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "paid":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/60";
      case "processing":
        return "bg-cyan-50 text-cyan-700 border-cyan-200/60";
      case "dispensed":
      case "shipped":
        return "bg-indigo-50 text-indigo-700 border-indigo-200/60";
      case "delivered":
        return "bg-blue-50 text-blue-700 border-blue-200/60";
      case "cancelled":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "refunded":
        return "bg-rose-50 text-rose-700 border-rose-200/60";
      default:
        return "bg-amber-50 text-amber-700 border-amber-200/60";
    }
  };

  async function downloadInvoice() {
    setDownloadingInvoice(true);
    try {
      const res = await apiFetch<{ pdfUrl: string }>(`/orders/${params.id}/invoice`);
      if (res?.pdfUrl) {
        window.open(res.pdfUrl, "_blank");
      } else {
        throw new Error("No invoice available");
      }
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to download invoice", type: "error" });
    } finally {
      setDownloadingInvoice(false);
    }
  }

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
      setMessage({
        text: `Refund amount cannot exceed ${formatCurrency(order.payment.amount, order.currency)}`,
        type: "error",
      });
      return;
    }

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
          metadata: { adminNotes, trackingNumber, trackingUrl },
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-80">
        <div className="size-10 rounded-full border-3 border-accent-brand/20 border-t-accent-brand animate-spin" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center max-w-md mx-auto">
        <p className="text-sm font-semibold text-ink-muted">Order not found</p>
        <Link
          href="/orders"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand"
        >
          <ArrowLeft className="size-3.5" /> Back to orders
        </Link>
      </div>
    );
  }

  const transitions = VALID_ORDER_TRANSITIONS[order.status] || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />

      {/* Header & Print action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary mb-2 transition-colors print:hidden"
          >
            <ArrowLeft className="size-3.5" /> Back to Orders
          </button>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-extrabold text-ink-primary tracking-tight">
              Order #{order.orderNumber}
            </h2>
            <span
              className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold border capitalize ${getStatusBadge(
                order.status
              )}`}
            >
              {order.status}
            </span>
          </div>
          <p className="text-xs text-ink-muted mt-1">{formatDateTime(order.createdAt)}</p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={downloadInvoice}
            disabled={downloadingInvoice}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-light border border-slate-200 text-xs font-bold text-ink-primary hover:bg-slate-50 transition-all shadow-xs disabled:opacity-50"
          >
            <FileText className="size-4 text-accent-brand" />
            {downloadingInvoice ? "Loading..." : "Download Invoice"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-light border border-slate-200 text-xs font-bold text-ink-primary hover:bg-slate-50 transition-all shadow-xs"
          >
            <Printer className="size-4 text-ink-secondary" />
            Print Packing Slip
          </button>
        </div>
      </div>

      {/* Notifications */}
      {message.text && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="size-4 text-rose-600 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Layout Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Items, Status updates, and Fulfillment info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Items Table */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-ink-primary">Prescription & Products</h3>
              <span className="text-xs font-bold text-ink-muted">{order.items?.length || 0} line item(s)</span>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs font-bold text-ink-muted uppercase border-b border-slate-100 pb-2">
                    <th className="pb-3">Product Name</th>
                    <th className="pb-3">Variant</th>
                    <th className="pb-3 text-center">Qty</th>
                    <th className="pb-3 text-right">Price</th>
                    <th className="pb-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items?.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 font-semibold text-ink-primary text-xs">
                        <div className="flex items-center gap-2">
                          <Pill className="size-4 text-accent-brand shrink-0" />
                          <span>{item.productName}</span>
                          {!!item.isPrescriptionOnly && (
                            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              POM
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 text-xs text-ink-muted">{item.variantName || "Standard"}</td>
                      <td className="py-3 text-xs font-bold text-ink-primary text-center">{item.quantity}</td>
                      <td className="py-3 text-xs font-medium text-ink-secondary text-right">
                        {formatCurrency(item.unitPrice, order.currency)}
                      </td>
                      <td className="py-3 text-xs font-extrabold text-ink-primary text-right">
                        {formatCurrency(item.totalPrice, order.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Breakdown */}
            <div className="mt-6 pt-4 border-t border-slate-100 space-y-2 max-w-xs ml-auto text-xs">
              <div className="flex justify-between text-ink-secondary">
                <span>Subtotal</span>
                <span className="font-semibold">{formatCurrency(order.subtotal, order.currency)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Shipping Fee</span>
                <span className="font-semibold">{formatCurrency(order.shippingFee, order.currency)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>VAT Total</span>
                <span className="font-semibold">{formatCurrency(order.vatTotal, order.currency)}</span>
              </div>
              <div className="flex justify-between text-ink-primary text-sm font-extrabold pt-2 border-t border-slate-200">
                <span>Grand Total</span>
                <span className="text-accent-brand">{formatCurrency(order.total, order.currency)}</span>
              </div>
            </div>
          </div>

          {/* Fulfillment & Delivery Details */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-ink-primary">Delivery & Logistics</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                  Shipping Address
                </label>
                <textarea
                  rows={3}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    Courier Tracking #
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. RM123456789GB"
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                    Tracking URL
                  </label>
                  <input
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    placeholder="https://royalmail.com/track/..."
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-muted uppercase mb-1">
                Internal Pharmacy Notes
              </label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Dispensary notes or special courier instructions..."
                className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={saveOrderMetadata}
              disabled={savingMetadata}
              className="px-5 py-2.5 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all disabled:opacity-50"
            >
              {savingMetadata ? "Saving..." : "Save Delivery & Notes"}
            </button>
          </div>

          {/* Status Timeline History */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs">
            <h3 className="text-base font-extrabold text-ink-primary mb-4">Audit & Status History</h3>
            <div className="space-y-3">
              {order.history?.map((h) => (
                <div key={h.id} className="flex items-start gap-3 text-xs">
                  <div className="size-2 rounded-full bg-accent-brand mt-1.5 shrink-0" />
                  <div className="flex-1">
                    <p className="font-bold text-ink-primary">
                      Status transitioned to{" "}
                      <span className="capitalize text-accent-brand">{h.toStatus}</span>
                    </p>
                    {h.note && <p className="text-ink-secondary mt-0.5">{h.note}</p>}
                    <p className="text-[10px] text-ink-muted mt-0.5">{formatDateTime(h.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Customer Info, Status Transitions, Refunds */}
        <div className="space-y-6">
          {/* Patient Card */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="flex size-10 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand font-bold text-sm">
                {order.user?.firstName?.[0] || "P"}
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-ink-primary">
                  {order.user?.firstName} {order.user?.lastName}
                </h4>
                <p className="text-xs text-ink-muted">{order.user?.email}</p>
              </div>
            </div>
            <Link
              href={`/users/${order.userId}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-accent-brand hover:underline"
            >
              View patient clinical record →
            </Link>
          </div>

          {/* State Transition Actions */}
          {transitions.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                Status Transitions
              </h4>
              <div className="grid grid-cols-1 gap-2">
                {transitions.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => confirmStatusChange(st)}
                    disabled={updating}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-accent-brand hover:text-ink-primary text-xs font-bold text-ink-primary transition-all capitalize text-left flex items-center justify-between"
                  >
                    <span>Move to {st}</span>
                    <span className="text-xs opacity-60">→</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Refund Management */}
          {order.payment && (
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider flex items-center gap-1.5">
                <RotateCcw className="size-4 text-rose-600" />
                Issue Refund
              </h4>
              <p className="text-xs text-ink-muted">
                Original Charge: {formatCurrency(order.payment.amount, order.currency)} via Stripe
              </p>
              <input
                type="number"
                step="0.01"
                placeholder="Amount (£)"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
              />
              <input
                type="text"
                placeholder="Reason for refund..."
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={issueRefund}
                disabled={refunding}
                className="w-full py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-all disabled:opacity-50"
              >
                {refunding ? "Processing Refund..." : "Issue Refund via Stripe"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
