"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { apiFetch, getApiUrl } from "@/lib/api-client";
import { getCheckoutIdempotencyKey, getCheckoutIdempotencyKeyForCart, clearCheckoutIdempotencyKeys } from "@/lib/checkout";
import { useCartStore, useCartHydrated } from "@/lib/cart-store";
import { AuthGuard } from "@/components/auth-guard";
import { StripeProvider } from "@/components/stripe-provider";
import { TrustSignals } from "@/components/trust-signals";
import {
  CardElement,
  useStripe,
  useElements,
  AddressElement,
} from "@stripe/react-stripe-js";
import Link from "next/link";

const API_URL = getApiUrl();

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
  const cartMode = searchParams?.get("cart") === "1";
  const cartItems = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clear);
  const cartHydrated = useCartHydrated();

  const variantId = searchParams?.get("variantId") || "";
  const quantity = parseInt(searchParams?.get("quantity") || "1");
  const consultationId = searchParams?.get("consultationId") || "";

  const [intent, setIntent] = useState<IntentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Guard against race conditions: the effect can fire createIntent more than
  // once (React StrictMode, re-renders, or a transient param state). If a later
  // request fails (e.g. a transient call that momentarily lacks consultationId),
  // its error must NOT clobber a valid intent already received, otherwise the
  // pay button disappears even though checkout is ready.
  const latestReqRef = useRef(0);
  const intentRef = useRef<IntentResponse | null>(null);

  useEffect(() => {
    // For cart checkout we must wait until the persisted cart has rehydrated
    // from localStorage before reading its contents.
    if (cartMode && !cartHydrated) return;
    if (!cartMode && !variantId && !consultationId) {
      setError("No product or consultation selected. Please go back and choose a treatment.");
      setLoading(false);
      return;
    }
    if (cartMode && cartItems.length === 0) {
      setError("Your cart is empty. Please add a product before checking out.");
      setLoading(false);
      return;
    }
    createIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartMode, cartHydrated, variantId, consultationId, quantity, cartItems.length]);

  const createIntent = async () => {
    const reqId = ++latestReqRef.current;
    try {
      const body: any = {};

      if (cartMode) {
        body.items = cartItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
      } else if (variantId) {
        body.items = [{ variantId, quantity }];
      }
      if (consultationId) {
        body.consultationId = consultationId;
      }

      const idempotencyKey = cartMode
        ? getCheckoutIdempotencyKeyForCart(
            cartItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
            user?.id || "",
          )
        : getCheckoutIdempotencyKey(consultationId, variantId, quantity);

      const data = await apiFetch<IntentResponse>("/payments/intent", {
        method: "POST",
        body: JSON.stringify({
          ...body,
          idempotencyKey,
        }),
      });

      // Ignore responses from a superseded request.
      if (latestReqRef.current !== reqId) return;

      if (!data.clientSecret) {
        // Only surface an error if we have no usable intent yet.
        if (!intentRef.current) {
          setError("Payment initialization failed: No client secret received. Please try again or contact support.");
        }
      } else {
        intentRef.current = data;
        setError("");
        setIntent(data);
      }
    } catch (err: unknown) {
      // Ignore stale responses and never clobber a valid intent.
      if (latestReqRef.current !== reqId) return;
      console.error("Checkout error:", err);
      if (!intentRef.current) {
        setError((err as Error).message || "Failed to load checkout. Please try again.");
      }
    } finally {
      if (latestReqRef.current === reqId) setLoading(false);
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
        cartMode={cartMode}
        onPaid={() => { if (cartMode) clearCart(); }}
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
  cartMode,
  onPaid,
}: {
  intent: IntentResponse;
  subtotal: number;
  shippingFee: number;
  discountTotal: number;
  vatTotal: number;
  total: number;
  firstItem?: IntentResponse["items"][0];
  quantity: number;
  cartMode: boolean;
  onPaid?: () => void;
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
      // The page mounts a legacy CardElement (not a Payment Element), so the
      // correct Stripe API is confirmCardPayment with the CardElement instance.
      // (stripe.confirmPayment requires a mounted Payment/Express Checkout
      // Element and would throw "elements should have a mounted Payment Element".)
      const cardElement = elements.getElement(CardElement);
      if (!cardElement) {
        setError("Card details are missing. Please re-enter your card.");
        setProcessing(false);
        return;
      }

      // Capture the delivery address from the AddressElement and pass it as
      // billing/shipping details so the payment method is complete.
      const addressElement = elements.getElement(AddressElement);
      const billingDetails: Record<string, unknown> = {};
      if (addressElement) {
        try {
          const { value } = await addressElement.getValue();
          if (value && value.name) {
            billingDetails.name = value.name;
            if (value.phone) billingDetails.phone = value.phone;
            billingDetails.address = {
              line1: value.address?.line1,
              line2: value.address?.line2,
              city: value.address?.city,
              state: value.address?.state,
              postal_code: value.address?.postal_code,
              country: value.address?.country,
            };
          }
        } catch {
          // Address not yet filled; Stripe will surface a clear validation error.
        }
      }

      const { error: confirmError } = await stripe.confirmCardPayment(
        intent.clientSecret,
        {
          payment_method: { card: cardElement, billing_details: billingDetails },
          return_url: `${window.location.origin}/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`,
        },
      );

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
        // This purchase is complete: clear the checkout idempotency key so a
        // later re-checkout of the same consultation starts a NEW purchase with a
        // NEW key (reusing the old key would make Stripe reject it).
        clearCheckoutIdempotencyKeys();
        // For cart checkouts, also empty the cart so another user/session never
        // sees this purchase's items (BUG-22) and a fresh purchase starts empty.
        onPaid?.();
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
              <CardElement
                options={{
                  style: {
                    base: {
                      fontSize: "16px",
                      color: "#1a1a1a",
                      "::placeholder": { color: "#a0a0a0" },
                      iconColor: "#1a5c3a",
                    },
                    invalid: { color: "#ef4444" },
                  },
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

            <TrustSignals className="mt-4 justify-center" />
          </form>
        </div>
      </div>
    </div>
  );
}
