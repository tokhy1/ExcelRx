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
  ExternalLink,
  Calendar,
  CheckSquare,
  Square,
  PackageCheck,
  AlertTriangle,
  RefreshCw,
  Undo2,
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
  refunds: Array<{ id: string; stripeRefundId: string; amount: string; reason: string; createdAt: string }> | null;
  user: { id: string; email: string; firstName: string; lastName: string } | null;
}

const COURIER_OPTIONS = [
  {
    id: "royal_mail_24",
    name: "Royal Mail Tracked 24",
    buildUrl: (tn: string) => (tn ? `https://www.royalmail.com/track-your-item#/tracking-results/${tn.trim()}` : ""),
  },
  {
    id: "royal_mail_48",
    name: "Royal Mail Tracked 48",
    buildUrl: (tn: string) => (tn ? `https://www.royalmail.com/track-your-item#/tracking-results/${tn.trim()}` : ""),
  },
  {
    id: "dpd",
    name: "DPD Next Day",
    buildUrl: (tn: string) => (tn ? `https://track.dpd.co.uk/parcels/${tn.trim()}` : ""),
  },
  {
    id: "dhl",
    name: "DHL Express",
    buildUrl: (tn: string) => (tn ? `https://www.dhl.com/en/express/tracking.html?AWB=${tn.trim()}` : ""),
  },
  {
    id: "citysprint",
    name: "CitySprint Local London (Same-Day)",
    buildUrl: (tn: string) => (tn ? `https://www.citysprint.co.uk/tracking/${tn.trim()}` : ""),
  },
  {
    id: "custom",
    name: "Other / Custom Courier",
    buildUrl: () => "",
  },
];

const DELIVERY_TIME_SLOTS = [
  "Standard (Anytime)",
  "Morning (08:00 - 12:00)",
  "Afternoon (12:00 - 17:00)",
  "Evening (17:00 - 21:00)",
];

interface StructuredAddress {
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  county: string;
  postcode: string;
  country: string;
}

function parseAddress(raw: string | undefined | null): StructuredAddress {
  const defaultAddr: StructuredAddress = {
    firstName: "",
    lastName: "",
    addressLine1: "",
    addressLine2: "",
    city: "London",
    county: "Greater London",
    postcode: "",
    country: "United Kingdom",
  };

  if (!raw) return defaultAddr;

  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        firstName: parsed.firstName || (parsed.name ? String(parsed.name).split(" ")[0] : ""),
        lastName: parsed.lastName || (parsed.name ? String(parsed.name).split(" ").slice(1).join(" ") : ""),
        addressLine1: parsed.addressLine1 || parsed.line1 || "",
        addressLine2: parsed.addressLine2 || parsed.line2 || "",
        city: parsed.city || "London",
        county: parsed.county || "Greater London",
        postcode: parsed.postcode || parsed.postalCode || "",
        country: parsed.country || "United Kingdom",
      };
    }
  } catch {
    const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0) {
      return {
        ...defaultAddr,
        addressLine1: lines[0] ?? "",
        addressLine2: lines.length > 3 ? (lines[1] ?? "") : "",
        city: lines.length > 2 ? (lines[lines.length - 2] ?? "London") : "London",
        postcode: lines.length > 1 ? (lines[lines.length - 1] ?? "") : "",
      };
    }
  }

  return defaultAddr;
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

  // Editable logistics fields state
  const [shippingAddress, setShippingAddress] = useState("");
  const [structuredAddress, setStructuredAddress] = useState<StructuredAddress>({
    firstName: "",
    lastName: "",
    addressLine1: "",
    addressLine2: "",
    city: "London",
    county: "Greater London",
    postcode: "",
    country: "United Kingdom",
  });
  const [addressMode, setAddressMode] = useState<"structured" | "raw">("structured");
  const [adminNotes, setAdminNotes] = useState("");
  const [courier, setCourier] = useState("royal_mail_24");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [deliverySlot, setDeliverySlot] = useState("Standard (Anytime)");
  const [checklist, setChecklist] = useState({
    dispensed: false,
    safetyChecked: false,
    packagingVerified: false,
    courierLabelAffixed: false,
  });

  const [savingMetadata, setSavingMetadata] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  // Exception handling modal state
  const [exceptionModalOpen, setExceptionModalOpen] = useState(false);
  const [exceptionReason, setExceptionReason] = useState("Customer not home / unavailable");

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
        const parsedAddr = parseAddress(data.shippingAddress);
        setStructuredAddress(parsedAddr);
        setShippingAddress(data.shippingAddress || "");
        if (data.metadata) {
          try {
            const meta = JSON.parse(data.metadata);
            setAdminNotes(meta.adminNotes || "");
            setTrackingNumber(meta.trackingNumber || "");
            setTrackingUrl(meta.trackingUrl || "");
            if (meta.courier) setCourier(meta.courier);
            if (meta.deliveryDate) setDeliveryDate(meta.deliveryDate);
            if (meta.deliverySlot) setDeliverySlot(meta.deliverySlot);
            if (meta.checklist) {
              setChecklist({
                dispensed: !!meta.checklist.dispensed,
                safetyChecked: !!meta.checklist.safetyChecked,
                packagingVerified: !!meta.checklist.packagingVerified,
                courierLabelAffixed: !!meta.checklist.courierLabelAffixed,
              });
            }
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

  const updateAddressField = (field: keyof StructuredAddress, value: string) => {
    setStructuredAddress((prev) => {
      const updated = { ...prev, [field]: value };
      setShippingAddress(JSON.stringify(updated));
      return updated;
    });
  };

  const toggleAddressMode = () => {
    if (addressMode === "raw") {
      const parsed = parseAddress(shippingAddress);
      setStructuredAddress(parsed);
      setAddressMode("structured");
    } else {
      setShippingAddress(JSON.stringify(structuredAddress, null, 2));
      setAddressMode("raw");
    }
  };

  const handleCourierChange = (newCourier: string) => {
    setCourier(newCourier);
    const courierObj = COURIER_OPTIONS.find((c) => c.id === newCourier);
    if (courierObj && trackingNumber && courierObj.id !== "custom") {
      setTrackingUrl(courierObj.buildUrl(trackingNumber));
    }
  };

  const handleTrackingNumberChange = (num: string) => {
    setTrackingNumber(num);
    const courierObj = COURIER_OPTIONS.find((c) => c.id === courier);
    if (courierObj && courierObj.id !== "custom") {
      setTrackingUrl(courierObj.buildUrl(num));
    }
  };

  const toggleChecklistItem = (key: keyof typeof checklist) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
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
    // Calculate already-refunded total
    const alreadyRefunded = (order.refunds || []).reduce(
      (sum, r) => sum + parseFloat(r.amount),
      0
    );
    const remaining = maxRefund - alreadyRefunded;
    if (isNaN(maxRefund) || amt > remaining) {
      setMessage({
        text: `Maximum refundable remaining: ${formatCurrency(remaining.toFixed(2), order.currency)}`,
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
      const finalAddress =
        addressMode === "structured"
          ? JSON.stringify(structuredAddress)
          : shippingAddress;

      await apiFetch(`/orders/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          shippingAddress: finalAddress,
          metadata: {
            adminNotes,
            trackingNumber,
            trackingUrl,
            courier,
            deliveryDate,
            deliverySlot,
            checklist,
          },
        }),
      });
      setMessage({ text: "Delivery & logistics details saved successfully", type: "success" });
      loadOrder();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update order details", type: "error" });
    } finally {
      setSavingMetadata(false);
    }
  }

  async function handleRecordDeliveryFailure() {
    setUpdating(true);
    try {
      await apiFetch(`/orders/${params.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "failed_delivery",
          note: `Delivery attempt failed: ${exceptionReason}`,
        }),
      });
      setExceptionModalOpen(false);
      setMessage({ text: `Delivery failure recorded (${exceptionReason})`, type: "success" });
      loadOrder();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to record delivery failure", type: "error" });
    } finally {
      setUpdating(false);
    }
  }

  async function handleReattemptDelivery() {
    setUpdating(true);
    try {
      await apiFetch(`/orders/${params.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "shipped",
          note: "Delivery re-attempt scheduled with courier",
        }),
      });
      setMessage({ text: "Delivery reattempt scheduled (status reset to shipped)", type: "success" });
      loadOrder();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update status", type: "error" });
    } finally {
      setUpdating(false);
    }
  }

  async function handleReturnToPharmacy() {
    setUpdating(true);
    try {
      await apiFetch(`/orders/${params.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "returned",
          note: "Parcel returned to pharmacy by courier",
        }),
      });
      setMessage({ text: "Order marked as returned to pharmacy", type: "success" });
      loadOrder();
    } catch (err: unknown) {
      setMessage({ text: (err as Error).message || "Failed to update status", type: "error" });
    } finally {
      setUpdating(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-80">
        <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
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
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-accent-brand/10 text-accent-brand">
                  <Truck className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-ink-primary">Delivery & Logistics Console</h3>
                  <p className="text-xs text-ink-muted">London delivery carrier dispatch, tracking & fulfillment control</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                <MapPin className="size-3" /> Greater London Territory
              </span>
            </div>

            {/* Delivery Exception Alert Banner */}
            {order.status === "failed_delivery" && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="size-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-rose-900 uppercase tracking-wider">
                      Active Delivery Exception
                    </h4>
                    <p className="text-xs text-rose-700 mt-0.5">
                      The courier reported a delivery failure for this parcel. Review options below:
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleReattemptDelivery}
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all disabled:opacity-50"
                  >
                    <RefreshCw className="size-3.5" /> Schedule Reattempt
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToPharmacy}
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-700 text-white text-xs font-bold hover:bg-slate-800 transition-all disabled:opacity-50"
                  >
                    <Undo2 className="size-3.5" /> Return to Pharmacy
                  </button>
                </div>
              </div>
            )}

            {/* Courier & Tracking Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1.5">
                  Courier Carrier
                </label>
                <select
                  value={courier}
                  onChange={(e) => handleCourierChange(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                >
                  {COURIER_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1.5">
                  Courier Tracking Number
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => handleTrackingNumberChange(e.target.value)}
                  placeholder="e.g. RM123456789GB / 1550..."
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1.5">
                  Tracking URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                  {trackingUrl && (
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-accent-brand hover:text-ink-primary text-ink-secondary text-xs font-bold transition-all flex items-center justify-center shrink-0"
                      title="Open tracking page"
                    >
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Delivery Schedule Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1.5">
                  Target Delivery / Dispatch Date
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1.5">
                  Delivery Window Time Slot
                </label>
                <select
                  value={deliverySlot}
                  onChange={(e) => setDeliverySlot(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                >
                  {DELIVERY_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Structured Address & Notes */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider">
                    Shipping Destination Address (London Territory)
                  </label>
                  <p className="text-[11px] text-ink-muted">Structured courier dispatch address</p>
                </div>
                <button
                  type="button"
                  onClick={toggleAddressMode}
                  className="text-[11px] font-bold text-accent-brand hover:underline"
                >
                  {addressMode === "structured" ? "Switch to Raw JSON / Text" : "Switch to Structured Form"}
                </button>
              </div>

              {addressMode === "structured" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80">
                  <div>
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      Recipient First Name
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.firstName}
                      onChange={(e) => updateAddressField("firstName", e.target.value)}
                      placeholder="e.g. John"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      Recipient Last Name
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.lastName}
                      onChange={(e) => updateAddressField("lastName", e.target.value)}
                      placeholder="e.g. Doe"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      Address Line 1 (Street & Building)
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.addressLine1}
                      onChange={(e) => updateAddressField("addressLine1", e.target.value)}
                      placeholder="e.g. 100 Oxford Street"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      Address Line 2 (Flat, Suite, Floor - Optional)
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.addressLine2}
                      onChange={(e) => updateAddressField("addressLine2", e.target.value)}
                      placeholder="e.g. Apt 4B, 3rd Floor"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      City / Borough
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.city}
                      onChange={(e) => updateAddressField("city", e.target.value)}
                      placeholder="e.g. London"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      County / Region
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.county}
                      onChange={(e) => updateAddressField("county", e.target.value)}
                      placeholder="e.g. Greater London"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      UK Postcode
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.postcode}
                      onChange={(e) => updateAddressField("postcode", e.target.value.toUpperCase())}
                      placeholder="e.g. W1D 1LL"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary uppercase focus:border-accent-brand focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-wider mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      value={structuredAddress.country}
                      onChange={(e) => updateAddressField("country", e.target.value)}
                      placeholder="United Kingdom"
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-ink-primary focus:border-accent-brand focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <textarea
                    rows={5}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Enter raw address JSON or multiline address text..."
                    className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-mono text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1.5">
                  Internal Pharmacy & Courier Notes
                </label>
                <textarea
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="e.g. Leave in safe place, cold chain pack included, customer gate code..."
                  className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                />
              </div>
            </div>

            {/* Pharmacy Fulfillment Checklist */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <PackageCheck className="size-4 text-primary-brand" />
                <h4 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                  Pharmacy Fulfillment & Quality Checklist
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => toggleChecklistItem("dispensed")}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                    checklist.dispensed
                      ? "bg-emerald-50/80 border-emerald-200 text-emerald-800 font-bold"
                      : "bg-white border-slate-200 text-ink-secondary"
                  }`}
                >
                  {checklist.dispensed ? (
                    <CheckSquare className="size-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Square className="size-4 text-slate-300 shrink-0" />
                  )}
                  <span>Dispensed by Registered Pharmacist</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleChecklistItem("safetyChecked")}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                    checklist.safetyChecked
                      ? "bg-emerald-50/80 border-emerald-200 text-emerald-800 font-bold"
                      : "bg-white border-slate-200 text-ink-secondary"
                  }`}
                >
                  {checklist.safetyChecked ? (
                    <CheckSquare className="size-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Square className="size-4 text-slate-300 shrink-0" />
                  )}
                  <span>Clinical Safety & Dosage Verified</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleChecklistItem("packagingVerified")}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                    checklist.packagingVerified
                      ? "bg-emerald-50/80 border-emerald-200 text-emerald-800 font-bold"
                      : "bg-white border-slate-200 text-ink-secondary"
                  }`}
                >
                  {checklist.packagingVerified ? (
                    <CheckSquare className="size-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Square className="size-4 text-slate-300 shrink-0" />
                  )}
                  <span>Tamper-Evident / Child-Resistant Packaging</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleChecklistItem("courierLabelAffixed")}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                    checklist.courierLabelAffixed
                      ? "bg-emerald-50/80 border-emerald-200 text-emerald-800 font-bold"
                      : "bg-white border-slate-200 text-ink-secondary"
                  }`}
                >
                  {checklist.courierLabelAffixed ? (
                    <CheckSquare className="size-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Square className="size-4 text-slate-300 shrink-0" />
                  )}
                  <span>London Courier Shipping Label Affixed</span>
                </button>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={saveOrderMetadata}
                disabled={savingMetadata}
                className="px-6 py-2.5 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all disabled:opacity-50 shadow-xs"
              >
                {savingMetadata ? "Saving Details..." : "Save Delivery & Logistics"}
              </button>

              {["shipped", "dispensed"].includes(order.status) && (
                <button
                  type="button"
                  onClick={() => setExceptionModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-all flex items-center gap-1.5"
                >
                  <AlertTriangle className="size-3.5" /> Log Delivery Exception
                </button>
              )}
            </div>
          </div>

          {/* Exception Modal */}
          {exceptionModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
              <div className="w-full max-w-md rounded-3xl bg-surface-light p-6 shadow-xl space-y-4">
                <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                    <AlertTriangle className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-ink-primary">Log Delivery Exception</h3>
                    <p className="text-xs text-ink-muted">Order #{order.orderNumber}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-bold text-ink-primary">Reason for Delivery Failure:</label>
                  <select
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-ink-primary focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  >
                    <option value="Customer not home / unavailable">Customer not home / unavailable</option>
                    <option value="Incomplete or incorrect London address">Incomplete or incorrect London address</option>
                    <option value="Building access code required">Building access code required</option>
                    <option value="Delivery refused by recipient">Delivery refused by recipient</option>
                    <option value="Courier transit delay / weather">Courier transit delay / weather</option>
                    <option value="Parcel damaged in transit">Parcel damaged in transit</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setExceptionModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-ink-secondary hover:bg-slate-100 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleRecordDeliveryFailure}
                    disabled={updating}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-all disabled:opacity-50"
                  >
                    {updating ? "Saving..." : "Record Failure"}
                  </button>
                </div>
              </div>
            </div>
          )}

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
          {order.payment && (() => {
            const charged = parseFloat(order.payment.amount);
            const alreadyRefunded = (order.refunds || []).reduce(
              (sum, r) => sum + parseFloat(r.amount), 0
            );
            const remaining = Math.max(0, charged - alreadyRefunded);
            const isFullyRefunded = remaining <= 0;

            return (
              <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-xs space-y-4">
                <h4 className="text-xs font-extrabold text-ink-primary uppercase tracking-wider flex items-center gap-1.5">
                  <RotateCcw className="size-4 text-rose-600" />
                  Refund Management
                </h4>

                {/* Balance breakdown */}
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Original charge</span>
                    <span className="font-extrabold text-ink-primary">{formatCurrency(order.payment.amount, order.currency)}</span>
                  </div>
                  {alreadyRefunded > 0 && (
                    <div className="flex justify-between">
                      <span className="text-ink-secondary">Total refunded</span>
                      <span className="font-bold text-rose-600">−{formatCurrency(alreadyRefunded.toFixed(2), order.currency)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex justify-between">
                    <span className="font-extrabold text-ink-primary">Remaining refundable</span>
                    <span className={`font-extrabold ${isFullyRefunded ? "text-ink-muted" : "text-emerald-600"}`}>
                      {isFullyRefunded ? "Fully refunded" : formatCurrency(remaining.toFixed(2), order.currency)}
                    </span>
                  </div>
                </div>

                {!isFullyRefunded && (
                  <>
                    <div className="space-y-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={remaining.toFixed(2)}
                        placeholder={`Amount £ (max £${remaining.toFixed(2)})`}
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
                    </div>

                    {/* Quick-fill buttons */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setRefundAmount(remaining.toFixed(2))}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold hover:bg-rose-100 transition-all"
                      >
                        Full refund £{remaining.toFixed(2)}
                      </button>
                      {order.items?.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setRefundAmount(parseFloat(item.totalPrice).toFixed(2))}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-ink-secondary text-[10px] font-bold hover:bg-slate-200 transition-all"
                        >
                          {item.productName} £{parseFloat(item.totalPrice).toFixed(2)}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={issueRefund}
                      disabled={refunding}
                      className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-all disabled:opacity-50"
                    >
                      {refunding ? "Processing Refund..." : "Issue Refund via Stripe"}
                    </button>
                  </>
                )}

                {/* Refund history log */}
                {(order.refunds || []).length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">Refund History</p>
                    {(order.refunds || []).map((r) => (
                      <div key={r.id} className="flex items-start justify-between text-xs py-2 border-b border-slate-50 last:border-0">
                        <div>
                          <p className="font-bold text-ink-primary">−{formatCurrency(r.amount, order.currency)}</p>
                          <p className="text-ink-muted mt-0.5">{r.reason}</p>
                          <p className="text-[10px] text-ink-muted">{formatDateTime(r.createdAt)}</p>
                        </div>
                        <span className="text-[10px] font-mono text-ink-muted truncate max-w-[80px]">{r.stripeRefundId?.slice(-8)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
