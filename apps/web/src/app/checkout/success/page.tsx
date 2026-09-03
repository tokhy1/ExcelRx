"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { clearCheckoutIdempotencyKeys } from "@/lib/checkout";
import { SectionHeading, SafetyStrip, Button } from "@excelrx/ui";
import { CheckCircle2, PackageCheck, ArrowRight, Clock, ShieldCheck } from "lucide-react";

interface OrderData {
  id: string;
  orderNumber: string;
  status: string;
  total: string;
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
          <div className="text-center space-y-3">
            <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
            <p className="text-sm font-semibold text-ink-muted">Verifying order confirmation...</p>
          </div>
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}

function SuccessContent() {
  const params = useSearchParams();
  const orderNumber = params?.get("orderNumber") || "";
  const orderId = params?.get("orderId") || "";
  const [verifiedOrder, setVerifiedOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    clearCheckoutIdempotencyKeys();
    apiFetch<{ orderId: string; status: string }>(`/payments/confirm`, {
      method: "POST",
      body: JSON.stringify({ orderId }),
    })
      .catch(() => {})
      .finally(() => {
        apiFetch<OrderData>(`/orders/${orderId}`)
          .then((data) => {
            if (data && (data.status === "paid" || data.status === "payment_pending")) {
              setVerifiedOrder(data);
            }
          })
          .catch(() => {})
          .finally(() => setLoading(false));
      });
  }, [orderId]);

  const displayOrderNumber = verifiedOrder?.orderNumber || orderNumber;
  const isVerified = verifiedOrder !== null;

  return (
    <>
      <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[70vh] flex items-center">
        <div className="mx-auto max-w-xl px-4 sm:px-6 w-full text-center">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="size-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 className="size-10" />
            </div>

            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Order Confirmed
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-2">
              Thank you for your order
            </h1>
            <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
              Your payment has been securely confirmed. Our clinical dispensing team is now processing your request.
            </p>

            {displayOrderNumber && (
              <div className="my-8 rounded-2xl bg-surface-brand border border-slate-200 p-5 text-left space-y-2">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Order Reference</span>
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    Paid
                  </span>
                </div>
                <p className="font-mono text-lg font-extrabold text-ink-primary">
                  {displayOrderNumber}
                </p>
                {verifiedOrder && (
                  <p className="text-xs text-ink-secondary pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span>Total Amount Paid:</span>
                    <strong className="text-ink-primary">£{Number(verifiedOrder.total).toFixed(2)}</strong>
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3">
              <Link
                href="/account/orders"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand py-3.5 px-6 text-sm font-bold text-surface-brand shadow-md hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                <PackageCheck className="size-4" />
                <span>Track in Patient Portal</span>
              </Link>
              <Link
                href="/treatments"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border-2 border-primary-brand/20 py-3 px-6 text-sm font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-all"
              >
                <span>Explore Treatments</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
