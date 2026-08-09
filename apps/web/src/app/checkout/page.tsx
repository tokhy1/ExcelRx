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

interface VariantDetail {
  id: string;
  price: string;
  sku: string;
  strength?: string;
  packSize?: string;
  productId: string;
  productName?: string;
  isPrescriptionOnly?: boolean;
}

export default function CheckoutPage() {
  return (
    <AuthGuard>
      <StripeProvider>
        <Suspense fallback={<Loading />}>
          <CheckoutContent />
        </Suspense>
      </StripeProvider>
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

  const stripe = useStripe();
  const elements = useElements();

  const variantId = searchParams.get("variantId") || "";
  const quantity = parseInt(searchParams.get("quantity") || "1");
  const consultationId = searchParams.get("consultationId") || "";

  const [variant, setVariant] = useState<VariantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [paymentResult, setPaymentResult] = useState<"success" | "failed" | null>(null);

  useEffect(() => {
    if (!variantId) {
      setError("No product variant selected. Please go back and choose a treatment.");
      setLoading(false);
      return;
    }
    loadVariant();
  }, [variantId]);

  const loadVariant = async () => {
    try {
      const product = await apiFetch<any>(`/catalog/products`);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  };

  const unitPrice = variant ? Number(variant.price) : 0;
  const vatRate = variant?.isPrescriptionOnly ? 0 : 20;
  const subtotal = unitPrice * quantity;
  const shippingFee = subtotal >= 40 ? 0 : 4.99;
  const vatAmount = subtotal * (vatRate / 100);
  const total = subtotal + shippingFee;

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

      const body: any = {
        items: [{ variantId, quantity }],
      };
      if (consultationId) body.consultationId = consultationId;

      const intent = await apiFetch<any>("/payments/intent", {
        method: "POST",
        body: JSON.stringify(body),
      });

      if (!intent.clientSecret) {
        setError("Failed to create payment. Please try again.");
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
        setPaymentResult("failed");
        setProcessing(false);
      } else {
        setPaymentResult("success");
        router.push(`/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`);
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during checkout.");
      setProcessing(false);
    }
  };

  if (loading) return <Loading />;

  if (error && !variant) {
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

          {paymentResult === "success" && (
            <div className="mb-6 p-4 bg-success/10 border border-success/20 rounded-xl text-sm text-success">
              Payment successful! Redirecting...
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8 mb-6">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Order Summary</h2>

              {variant && (
                <div className="flex justify-between items-center py-3 border-b border-gray-100">
                  <div>
                    <p className="font-medium text-text-primary">{variant.productName || "Product"}</p>
                    <p className="text-sm text-text-secondary">
                      {variant.strength && `${variant.strength} — `}{variant.packSize || variant.sku}
                      {variant.isPrescriptionOnly && (
                        <span className="badge-pom ml-2">Prescription Only</span>
                      )}
                    </p>
                  </div>
                  <p className="font-medium text-text-primary">x{quantity}</p>
                </div>
              )}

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
                {vatRate > 0 && (
                  <div className="flex justify-between text-text-secondary">
                    <span>VAT ({vatRate}%)</span>
                    <span>£{vatAmount.toFixed(2)}</span>
                  </div>
                )}
                {vatRate === 0 && (
                  <div className="flex justify-between text-text-muted">
                    <span>VAT</span>
                    <span>Exempt (Prescription)</span>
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
              Your payment is processed securely by Stripe.{' '}
              {variant?.isPrescriptionOnly && 'Medicines are non-returnable once dispensed.'}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
