"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { clearCheckoutIdempotencyKeys } from "@/lib/checkout";

interface OrderData {
  id: string;
  orderNumber: string;
  status: string;
  total: string;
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
    // The purchase tied to this checkout idempotency key is now complete. Clear
    // the key (it was also cleared on submit) so that re-checking-out the same
    // consultation starts a fresh purchase with a fresh key — reusing the old
    // key would make Stripe reject it as already used with different params.
    clearCheckoutIdempotencyKeys();
    // Finalize the order server-side (idempotent). This guarantees the order
    // leaves payment_pending even if the Stripe webhook was delayed or lost.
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
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
      <div className="w-full max-w-md mx-4 text-center">
        <div className="bg-white rounded-2xl shadow-card p-8 animate-fade-in-up">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${isVerified ? "bg-success/10" : "bg-warning/10"}`}>
            {isVerified ? (
              <svg className="w-10 h-10 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-10 h-10 text-warning" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
          </div>

          <h2 className="heading-md mb-2">
            {isVerified ? "Payment Confirmed!" : "Processing Payment..."}
          </h2>
          <p className="text-text-secondary mb-6">
            {isVerified
              ? "Thank you for your order. Your payment has been processed successfully."
              : "Your payment is being processed. Please check back shortly."}
          </p>

          {displayOrderNumber && (
            <div className="bg-surface-warm rounded-xl p-4 mb-6 text-left">
              <p className="text-sm text-text-muted">Order Number</p>
              <p className="font-mono font-semibold text-text-primary">{displayOrderNumber}</p>
              {verifiedOrder && (
                <p className="text-sm text-text-secondary mt-1">
                  Total: £{Number(verifiedOrder.total).toFixed(2)}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3">
            <Link href="/consultations" className="btn-primary">
              View My Consultations
            </Link>
            <Link href="/treatments" className="btn-outline">
              Continue Shopping
            </Link>
            <Link href="/account" className="text-sm text-text-secondary hover:text-primary">
              Go to My Account
            </Link>
          </div>
        </div>

        <p className="text-xs text-text-muted mt-6">
          A confirmation email with your order details will be sent shortly.
        </p>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
