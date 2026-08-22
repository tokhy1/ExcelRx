"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { apiFetch, getApiUrl } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { StripeProvider } from "@/components/stripe-provider";
import {
  PaymentElement,
  useStripe,
  useElements,
  AddressElement,
} from "@stripe/react-stripe-js";
import Link from "next/link";

const API_URL = getApiUrl();

// Stable per-checkout idempotency key so that retries, React StrictMode
// double-invokes, and navigation remounts reuse the SAME server-side order
// instead of creating duplicate payments.
function getCheckoutIdempotencyKey(consultationId: string, variantId: string): string {
  const storageKey = `checkout_idem_${consultationId || variantId || "cart"}`;
  if (typeof window !== "undefined") {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const key = `cko_${crypto.randomUUID()}`;
    window.sessionStorage.setItem(storageKey, key);
    return key;
  }
  return `cko_${Math.random().toString(36).slice(2)}`;
}

interface IntentResponse {
  clientSecret: string;
  orderId: string;
  orderNumber: string;
  total: string;
  subtotal: string;
  shippingFee: string;
  discountTotal: string;
  vatTotal: string;
  items: Array<{
    variantId: string;
    productName: string;
    variantName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    vatRate: number;
    isPrescriptionOnly: boolean;
  }>;
}

export default function CheckoutPage() {
  return (
    <AuthGuard>
      <Suspense fallback={<Loading />}>
        <CheckoutContent />
      </Suspense>
    </AuthGuard>
  );
}

function Loading() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
        <p className="text-text-secondary">Loading checkout...</p>
      </div>
    </div>
  );
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const variantId = searchParams?.get("variantId") || "";
  const quantity = parseInt(searchParams?.get("quantity") || "1");
  const consultationId = searchParams?.get("consultationId") || "";

  const [intent, setIntent] = useState<IntentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!variantId && !consultationId) {
      setError("No product or consultation selected. Please go back and choose a treatment.");
      setLoading(false);
      return;
    }
    createIntent();
  }, [variantId, consultationId, quantity]);

  const createIntent = async () => {
    try {
      const body: any = {};
      
      if (variantId) {
        body.items = [{ variantId, quantity }];
      }
      if (consultationId) {
        body.consultationId = consultationId;
      }

      const data = await apiFetch<IntentResponse>("/payments/intent", {
        method: "POST",
        body: JSON.stringify({
          ...body,
          idempotencyKey: getCheckoutIdempotencyKey(consultationId, variantId),
        }),
      });

      if (!data.clientSecret) {
        setError("Payment initialization failed: No client secret received. Please try again or contact support.");
      } else {
        setIntent(data);
      }
    } catch (err: unknown) {
      console.error("Checkout error:", err);
      setError((err as Error).message || "Failed to load checkout. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Loading />;

  if (error || !intent) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="text-center max-w-md mx-4">
          <div className="bg-white rounded-2xl shadow-card p-8">
            <div className="w-16 h-16 rounded-full bg-error/10 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-error" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h2 className="heading-md mb-2">Checkout Error</h2>
            <p className="text-text-secondary mb-6">{error}</p>
            <Link href="/treatments" className="btn-primary">Browse Treatments</Link>
          </div>
        </div>
      </div>
    );
  }

  const total = Number(intent.total);
  const amount = Math.round(total * 100);
  const firstItem = intent.items[0];
  const subtotal = Number(intent.subtotal);
  const shippingFee = Number(intent.shippingFee);
  const discountTotal = Number(intent.discountTotal);
  const vatTotal = Number(intent.vatTotal);

  return (
    <StripeProvider clientSecret={intent.clientSecret} amount={amount}>
      <CheckoutForm
        intent={intent}
        subtotal={subtotal}
        shippingFee={shippingFee}
        discountTotal={discountTotal}
        vatTotal={vatTotal}
        total={total}
        firstItem={firstItem}
        quantity={quantity}
      />
    </StripeProvider>
  );
}

function CheckoutForm({
  intent,
  subtotal,
  shippingFee,
  discountTotal,
  vatTotal,
  total,
  firstItem,
  quantity,
}: {
  intent: IntentResponse;
  subtotal: number;
  shippingFee: number;
  discountTotal: number;
  vatTotal: number;
  total: number;
  firstItem?: IntentResponse["items"][0];
  quantity: number;
}) {
  const router = useRouter();
  const stripe = useStripe();
  const elements = useElements();

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    setError("");

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setError(submitError.message || "Validation error");
        setProcessing(false);
        return;
      }

      const { error: confirmError } = await stripe.confirmPayment({
        clientSecret: intent.clientSecret,
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`,
        },
        redirect: "if_required",
      });

      if (confirmError) {
        setError(confirmError.message || "Payment failed. Please try again.");
        setProcessing(false);
      } else {
        // Finalize the order server-side even if the Stripe webhook is delayed
        // or lost, so the order never gets stuck in payment_pending.
        try {
          await apiFetch(`/payments/confirm`, {
            method: "POST",
            body: JSON.stringify({ orderId: intent.orderId }),
          });
        } catch {
          // Non-fatal: the webhook will still reconcile the order.
        }
        router.push(
          `/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`,
        );
      }
    } catch (err: unknown) {
      setError((err as Error).message || "An error occurred during checkout.");
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-surface-warm section-padding">
      <div className="container-page">
        <div className="max-w-2xl mx-auto">
          <h1 className="heading-md mb-2">Checkout</h1>
          <p className="text-text-secondary mb-8">Complete your order securely with Stripe</p>

          {error && (
            <div className="mb-6 p-4 bg-error/10 border border-error/20 rounded-xl text-sm text-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8 mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Order Summary</h2>

              <div className="space-y-3">
                {intent.items.map((item, i) => (
                  <div key={i} className="flex justify-between items-center py-3 border-b border-gray-100">
                    <div>
                      <p className="font-medium text-text-primary">{item.productName}</p>
                      <p className="text-sm text-text-secondary">
                        {item.variantName}
                        {item.isPrescriptionOnly && (
                          <span className="badge-pom ml-2">Prescription Only</span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-text-primary">x{item.quantity}</p>
                      <p className="text-sm text-text-secondary">
                        £{item.totalPrice.toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-text-secondary">
                  <span>Subtotal</span>
                  <span>£{subtotal.toFixed(2)}</span>
                </div>
                {shippingFee > 0 ? (
                  <div className="flex justify-between text-text-secondary">
                    <span>Shipping</span>
                    <span>£{shippingFee.toFixed(2)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-success">
                    <span>Shipping</span>
                    <span>FREE</span>
                  </div>
                )}
                {vatTotal > 0 ? (
                  <div className="flex justify-between text-text-secondary">
                    <span>VAT</span>
                    <span>£{vatTotal.toFixed(2)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-text-muted">
                    <span>VAT</span>
                    <span>Exempt (Prescription)</span>
                  </div>
                )}
                {discountTotal > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Discount</span>
                    <span>-£{discountTotal.toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-100">
                <span className="font-semibold text-text-primary">Total</span>
                <span className="text-lg font-bold text-primary">£{total.toFixed(2)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8 mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Delivery Address</h2>
              <AddressElement options={{ mode: "shipping" }} />
            </div>

            <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8 mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Payment Details</h2>
              <PaymentElement
                options={{
                  layout: "tabs",
                  wallets: { applePay: "never", googlePay: "never" },
                }}
              />
            </div>

            <button
              type="submit"
              disabled={!stripe || !elements || processing}
              className="btn-primary w-full text-lg py-4"
            >
              {processing ? (
                <span className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Processing...
                </span>
              ) : (
                `Pay £${total.toFixed(2)}`
              )}
            </button>

            <p className="text-xs text-text-muted text-center mt-4">
              Your payment is processed securely by Stripe.
              {firstItem?.isPrescriptionOnly && " Medicines are non-returnable once dispensed."}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
