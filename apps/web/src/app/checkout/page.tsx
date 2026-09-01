"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { apiFetch, getApiUrl } from "@/lib/api-client";
import { getCheckoutIdempotencyKey, getCheckoutIdempotencyKeyForCart, clearCheckoutIdempotencyKeys } from "@/lib/checkout";
import { useCartStore, useCartHydrated } from "@/lib/cart-store";
import { AuthGuard } from "@/components/auth-guard";
import { StripeProvider } from "@/components/stripe-provider";
import {
  Badge,
  SafetyStrip,
  Button,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@excelrx/ui";
import {
  CardElement,
  useStripe,
  useElements,
  AddressElement,
} from "@stripe/react-stripe-js";
import Link from "next/link";
import { ShieldCheck, Truck, Lock, AlertCircle, ArrowRight } from "lucide-react";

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
    <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
      <div className="text-center space-y-3">
        <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
        <p className="text-sm font-semibold text-ink-muted">Initializing secure checkout session...</p>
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

  const latestReqRef = useRef(0);
  const intentRef = useRef<IntentResponse | null>(null);

  useEffect(() => {
    if (cartMode && !cartHydrated) return;
    if (!cartMode && !variantId && !consultationId) {
      setError("No medication or consultation selected. Please return to treatments.");
      setLoading(false);
      return;
    }
    if (cartMode && cartItems.length === 0) {
      setError("Your basket is empty. Please add a medicine before checking out.");
      setLoading(false);
      return;
    }
    createIntent();
  }, [cartMode, cartHydrated, variantId, consultationId, quantity, cartItems.length]);

  const createIntent = async () => {
    const reqId = ++latestReqRef.current;
    try {
      const body: Record<string, unknown> = {};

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
            user?.id || ""
          )
        : getCheckoutIdempotencyKey(consultationId, variantId, quantity);

      const data = await apiFetch<IntentResponse>("/payments/intent", {
        method: "POST",
        body: JSON.stringify({
          ...body,
          idempotencyKey,
        }),
      });

      if (latestReqRef.current !== reqId) return;

      if (!data.clientSecret) {
        if (!intentRef.current) {
          setError("Payment initialization failed: No client secret received. Please try again or contact support.");
        }
      } else {
        intentRef.current = data;
        setError("");
        setIntent(data);
      }
    } catch (err: unknown) {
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
      <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
        <div className="text-center max-w-md mx-4">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
            <div className="size-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="size-8" />
            </div>
            <h2 className="text-xl font-extrabold text-ink-primary mb-2">Checkout Error</h2>
            <p className="text-sm text-ink-secondary mb-6">{error}</p>
            <Link
              href="/treatments"
              className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
            >
              Browse Treatments
            </Link>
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
        onPaid={() => {
          if (cartMode) clearCart();
        }}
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
      const cardElement = elements.getElement(CardElement);
      if (!cardElement) {
        setError("Card details are missing. Please enter your card information.");
        setProcessing(false);
        return;
      }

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
          // Address not yet filled
        }
      }

      const { error: confirmError } = await stripe.confirmCardPayment(
        intent.clientSecret,
        {
          payment_method: { card: cardElement, billing_details: billingDetails },
          return_url: `${window.location.origin}/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`,
        }
      );

      if (confirmError) {
        setError(confirmError.message || "Payment processing failed. Please check card details.");
        setProcessing(false);
      } else {
        try {
          await apiFetch(`/payments/confirm`, {
            method: "POST",
            body: JSON.stringify({ orderId: intent.orderId }),
          });
        } catch {
          // Webhook fallback
        }
        clearCheckoutIdempotencyKeys();
        onPaid?.();
        router.push(
          `/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`
        );
      }
    } catch (err: unknown) {
      setError((err as Error).message || "An unexpected error occurred during checkout.");
      setProcessing(false);
    }
  };

  return (
    <>
      <section className="bg-surface-brand pt-36 pb-12 sm:pt-40 sm:pb-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/">Home</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/cart">Basket</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Secure Checkout</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
            256-bit Encrypted Checkout
          </span>
          <h1 className="text-3xl font-extrabold text-ink-primary sm:text-4xl mt-2">
            Order Checkout
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Dispatched in plain, unmarked packaging from our Cardiff registered pharmacy premises.
          </p>
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          {error && (
            <div className="mb-8 flex items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
              <AlertCircle className="size-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Order Items Review */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-extrabold text-ink-primary mb-6">
                1. Order Review
              </h2>

              <div className="divide-y divide-slate-100 mb-6">
                {intent.items.map((item, i) => (
                  <div key={i} className="py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-extrabold text-sm text-ink-primary">{item.productName}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-ink-muted">{item.variantName}</span>
                        {item.isPrescriptionOnly && (
                          <Badge variant="pom">POM</Badge>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-ink-muted">Qty: {item.quantity}</p>
                      <p className="font-extrabold text-sm text-ink-primary mt-0.5">
                        £{item.totalPrice.toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Price Calculation Breakdown */}
              <div className="pt-4 border-t border-slate-100 space-y-2 text-sm">
                <div className="flex justify-between text-ink-secondary">
                  <span>Subtotal</span>
                  <span className="font-bold text-ink-primary">£{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-ink-secondary">
                  <span>Tracked UK Shipping</span>
                  <span className="font-bold text-ink-primary">
                    {shippingFee > 0 ? `£${shippingFee.toFixed(2)}` : <span className="text-emerald-600 font-extrabold uppercase text-xs">FREE</span>}
                  </span>
                </div>
                {vatTotal > 0 ? (
                  <div className="flex justify-between text-ink-secondary">
                    <span>VAT</span>
                    <span className="font-bold text-ink-primary">£{vatTotal.toFixed(2)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-ink-muted text-xs">
                    <span>VAT</span>
                    <span>Zero-rated (Prescription Supply)</span>
                  </div>
                )}
                {discountTotal > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Discount</span>
                    <span>-£{discountTotal.toFixed(2)}</span>
                  </div>
                )}
                <div className="pt-3 border-t border-slate-100 flex justify-between items-baseline">
                  <span className="text-base font-extrabold text-ink-primary">Total to Pay</span>
                  <span className="text-2xl font-extrabold text-ink-primary">
                    £{total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Delivery Address Element */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-extrabold text-ink-primary mb-6">
                2. Delivery Address
              </h2>
              <AddressElement
                options={{
                  mode: "shipping",
                  allowedCountries: ["GB"],
                  defaultValues: { address: { country: "GB" } },
                }}
              />
            </div>

            {/* Payment Method Element */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-extrabold text-ink-primary mb-6">
                3. Card Payment
              </h2>
              <div className="p-4 rounded-2xl border border-slate-200 bg-surface-brand">
                <CardElement
                  options={{
                    style: {
                      base: {
                        fontSize: "15px",
                        color: "#0f172a",
                        fontFamily: "Manrope, sans-serif",
                        "::placeholder": { color: "#94a3b8" },
                        iconColor: "#00a896",
                      },
                      invalid: { color: "#ef4444" },
                    },
                  }}
                />
              </div>
            </div>

            {/* Pay Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={!stripe || !elements || processing}
              className="w-full py-4 text-base justify-center"
            >
              {processing ? (
                <span className="flex items-center gap-2">
                  <div className="size-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  <span>Processing Secure Payment...</span>
                </span>
              ) : (
                <span>Pay £{total.toFixed(2)} & Complete Order</span>
              )}
            </Button>

            <p className="text-xs text-ink-muted text-center">
              Your payment is processed securely by Stripe.{" "}
              {firstItem?.isPrescriptionOnly &&
                "Medicines are non-returnable once dispatched under UK pharmacy regulations."}
            </p>

            <div className="pt-6 border-t border-slate-200 grid grid-cols-3 gap-4 text-center">
              <div className="space-y-1">
                <Truck className="size-5 text-accent-brand mx-auto" />
                <p className="text-xs font-bold text-ink-primary">Tracked Delivery</p>
                <p className="text-[10px] text-ink-muted">Plain Packaging</p>
              </div>
              <div className="space-y-1">
                <ShieldCheck className="size-5 text-accent-brand mx-auto" />
                <p className="text-xs font-bold text-ink-primary">GPhC Registered</p>
                <p className="text-[10px] text-ink-muted">Cardiff #9013248</p>
              </div>
              <div className="space-y-1">
                <Lock className="size-5 text-accent-brand mx-auto" />
                <p className="text-xs font-bold text-ink-primary">256-bit SSL</p>
                <p className="text-[10px] text-ink-muted">Stripe Verified</p>
              </div>
            </div>
          </form>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
