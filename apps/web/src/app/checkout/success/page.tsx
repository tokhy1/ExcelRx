"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function SuccessContent() {
  const params = useSearchParams();
  const orderNumber = params.get("orderNumber") || "";
  const orderId = params.get("orderId") || "";

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
      <div className="w-full max-w-md mx-4 text-center">
        <div className="bg-white rounded-2xl shadow-card p-8 animate-fade-in-up">
          <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>

          <h2 className="heading-md mb-2">Payment Confirmed!</h2>
          <p className="text-text-secondary mb-6">
            Thank you for your order. Your payment has been processed successfully.
          </p>

          {orderNumber && (
            <div className="bg-surface-warm rounded-xl p-4 mb-6 text-left">
              <p className="text-sm text-text-muted">Order Number</p>
              <p className="font-mono font-semibold text-text-primary">{orderNumber}</p>
            </div>
          )}

          <div className="flex flex-col gap-3">
            {orderId && (
              <Link
                href={`/consultations`}
                className="btn-primary"
              >
                View My Consultations
              </Link>
            )}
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
