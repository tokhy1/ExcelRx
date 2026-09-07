"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";
import { getCheckoutIdempotencyKey, clearCheckoutIdempotencyKeys } from "@/lib/checkout";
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
import { CardElement, useStripe, useElements } from "@stripe/react-stripe-js";
import Link from "next/link";
import { ShieldCheck, Truck, Lock, AlertCircle, MapPin, CheckCircle2, Loader2 } from "lucide-react";
import { validateLondonPostcode, lookupLondonPostcode } from "@excelrx/utils/client";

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

interface AddressFields {
  name: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  phone: string;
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
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const variantId = searchParams?.get("variantId") || "";
  const quantity = parseInt(searchParams?.get("quantity") || "1");
  const consultationId = searchParams?.get("consultationId") || "";

  const [intent, setIntent] = useState<IntentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const latestReqRef = useRef(0);
  const intentRef = useRef<IntentResponse | null>(null);

  useEffect(() => {
    if (!variantId && !consultationId) {
      setError("No medication or consultation selected. Please return to treatments.");
      setLoading(false);
      return;
    }
    createIntent();
  }, [variantId, consultationId, quantity]);

  const createIntent = async () => {
    const reqId = ++latestReqRef.current;
    try {
      const body: Record<string, unknown> = {};

      if (variantId) {
        body.items = [{ variantId, quantity }];
      }
      if (consultationId) {
        body.consultationId = consultationId;
      }

      const idempotencyKey = getCheckoutIdempotencyKey(consultationId, variantId, quantity);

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
        userEmail={user?.email}
      />
    </StripeProvider>
  );
}

/* ─────────────────────────────────────────────────────────
   Address input field wrapper
───────────────────────────────────────────────────────── */
function AddressInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  required,
  autoComplete,
  hint,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-bold text-ink-primary uppercase tracking-wide">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        id={id}
        type="text"
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink-primary placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-brand/40 focus:border-accent-brand transition-all disabled:bg-slate-50 disabled:text-ink-muted"
      />
      {hint && <p className="text-[11px] text-ink-muted">{hint}</p>}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Postcode field with live lookup + London validation
───────────────────────────────────────────────────────── */
type PostcodeStatus = "idle" | "loading" | "valid" | "not-london" | "invalid";

function PostcodeField({
  value,
  onChange,
  onLookupResult,
}: {
  value: string;
  onChange: (v: string) => void;
  onLookupResult: (city: string, isValid: boolean) => void;
}) {
  const [status, setStatus] = useState<PostcodeStatus>("idle");
  const [message, setMessage] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lookup = useCallback(
    async (raw: string) => {
      const local = validateLondonPostcode(raw);

      if (!raw.trim()) {
        setStatus("idle");
        setMessage("");
        onLookupResult("", false);
        return;
      }

      if (!local.valid) {
        setStatus("invalid");
        setMessage(local.error || "Invalid UK postcode.");
        onLookupResult("", false);
        return;
      }

      if (!local.isLondon) {
        setStatus("not-london");
        setMessage(
          `We only deliver within London & Greater London. "${local.formatted}" is outside our delivery zone.`
        );
        onLookupResult("", false);
        return;
      }

      // Valid London postcode — do live lookup for city/district
      setStatus("loading");
      setMessage("");
      try {
        const result = await lookupLondonPostcode(raw);
        if (result.success) {
          setStatus("valid");
          setMessage(`✓ ${result.city || "London"} — within our delivery zone`);
          onLookupResult(result.city || "London", true);
        } else {
          setStatus("not-london");
          setMessage(result.error || "Address not within London delivery zone.");
          onLookupResult("", false);
        }
      } catch {
        // Offline fallback — local check already passed
        setStatus("valid");
        setMessage("✓ Within our London delivery zone");
        onLookupResult("London", true);
      }
    },
    [onLookupResult]
  );

  const handleChange = (raw: string) => {
    onChange(raw);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    // Only trigger lookup when postcode looks complete (>= 5 chars)
    const clean = raw.trim().replace(/\s+/g, "");
    if (clean.length >= 5) {
      debounceRef.current = setTimeout(() => lookup(raw), 600);
    } else {
      setStatus("idle");
      setMessage("");
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="postcode" className="text-xs font-bold text-ink-primary uppercase tracking-wide">
        Postcode <span className="text-red-500">*</span>
      </label>
      <div className="relative">
        <input
          id="postcode"
          type="text"
          autoComplete="postal-code"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="e.g. SW1A 1AA"
          required
          maxLength={8}
          className={`w-full rounded-xl border px-4 py-3 pr-10 text-sm text-ink-primary placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all uppercase
            ${status === "valid" ? "border-emerald-400 bg-emerald-50/30 focus:ring-emerald-400/30 focus:border-emerald-400" : ""}
            ${status === "not-london" || status === "invalid" ? "border-red-400 bg-red-50/30 focus:ring-red-400/30 focus:border-red-400" : ""}
            ${status === "idle" || status === "loading" ? "border-slate-200 bg-white focus:ring-accent-brand/40 focus:border-accent-brand" : ""}
          `}
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
          {status === "loading" && <Loader2 className="size-4 text-accent-brand animate-spin" />}
          {status === "valid" && <CheckCircle2 className="size-4 text-emerald-500" />}
          {(status === "not-london" || status === "invalid") && <AlertCircle className="size-4 text-red-500" />}
          {status === "idle" && <MapPin className="size-4 text-slate-400" />}
        </div>
      </div>

      {message && (
        <p
          className={`text-[11px] font-medium ${
            status === "valid" ? "text-emerald-600" : "text-red-600"
          }`}
        >
          {message}
        </p>
      )}

      {status === "idle" && (
        <p className="text-[11px] text-ink-muted">
          Enter your London postcode — your city will be filled automatically.
        </p>
      )}
    </div>
  );
}

interface SavedAddress {
  id: string;
  type: "shipping" | "billing";
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  county: string | null;
  postcode: string;
  country: string;
  isDefault: boolean;
}

/* ─────────────────────────────────────────────────────────
   Main CheckoutForm
───────────────────────────────────────────────────────── */
function CheckoutForm({
  intent,
  subtotal,
  shippingFee,
  discountTotal,
  vatTotal,
  total,
  firstItem,
  quantity,
  userEmail,
}: {
  intent: IntentResponse;
  subtotal: number;
  shippingFee: number;
  discountTotal: number;
  vatTotal: number;
  total: number;
  firstItem?: IntentResponse["items"][0];
  quantity: number;
  userEmail?: string;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const stripe = useStripe();
  const elements = useElements();

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [addressValid, setAddressValid] = useState(false);
  const [line1Error, setLine1Error] = useState("");

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("new");
  const [saveToAccount, setSaveToAccount] = useState(true);

  const [address, setAddress] = useState<AddressFields>({
    name: "",
    line1: "",
    line2: "",
    city: "",
    postcode: "",
    phone: "",
  });

  // Guard: only load saved addresses once per mount regardless of user
  // identity changes. Without this, a re-render that updates `user` (e.g.
  // token refresh) clears a partially-filled form.
  const hasLoadedAddressesRef = useRef(false);

  // Load saved addresses from user account
  useEffect(() => {
    if (hasLoadedAddressesRef.current) return;
    hasLoadedAddressesRef.current = true;

    let isMounted = true;
    const loadUserAddresses = async () => {
      try {
        const data = await apiFetch<SavedAddress[]>("/auth/me/addresses");
        if (!isMounted) return;
        const shipping = (data || []).filter((a) => a.type === "shipping" || !a.type);
        setSavedAddresses(shipping);

        const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
        const userPhone = user?.phone || "";

        if (shipping.length > 0 && shipping[0]) {
          const defaultAddr = shipping.find((a) => a.isDefault) ?? shipping[0];
          setSelectedAddressId(defaultAddr.id);
          setAddress({
            name: fullName || "",
            line1: defaultAddr.addressLine1,
            line2: defaultAddr.addressLine2 || "",
            city: defaultAddr.city,
            postcode: defaultAddr.postcode,
            phone: userPhone,
          });
          setAddressValid(true);
        } else {
          setSelectedAddressId("new");
          setAddress((prev) => ({
            ...prev,
            name: fullName || prev.name,
            phone: userPhone || prev.phone,
          }));
        }
      } catch {
        if (!isMounted) return;
        setSelectedAddressId("new");
        const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
        if (fullName) {
          setAddress((prev) => ({ ...prev, name: fullName }));
        }
      } finally {
        if (isMounted) setLoadingAddresses(false);
      }
    };

    loadUserAddresses();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const handleSelectSavedAddress = (saved: SavedAddress) => {
    setSelectedAddressId(saved.id);
    const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
    setAddress({
      name: fullName || address.name || "",
      line1: saved.addressLine1,
      line2: saved.addressLine2 || "",
      city: saved.city,
      postcode: saved.postcode,
      phone: user?.phone || address.phone || "",
    });
    setAddressValid(true);
    setLine1Error("");
    setError("");
  };

  const handleSelectNewAddress = () => {
    setSelectedAddressId("new");
    const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
    setAddress({
      name: fullName || "",
      line1: "",
      line2: "",
      city: "",
      postcode: "",
      phone: user?.phone || "",
    });
    setAddressValid(false);
    setLine1Error("");
    setError("");
  };

  const updateAddress = (field: keyof AddressFields) => (value: string) =>
    setAddress((prev) => ({ ...prev, [field]: value }));

  const handleLine1Change = (val: string) => {
    updateAddress("line1")(val);
    const startsCorrectly = /^(\d|flat|floor|unit|apt|apartment|house|suite|no\.?\s|[0-9]+[a-zA-Z]?\s)/i.test(val.trim());
    if (val.trim().length > 0 && !startsCorrectly) {
      setLine1Error("Address line 1 should start with a house/building number or flat/unit (e.g. '42 High Street' or 'Flat 3B').");
    } else {
      setLine1Error("");
    }
  };

  const handleLookupResult = useCallback((city: string, isValid: boolean) => {
    if (city) {
      setAddress((prev) => ({ ...prev, city }));
    }
    setAddressValid(isValid);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    // Guard: required fields
    if (!address.name.trim() || !address.line1.trim() || !address.postcode.trim()) {
      setError("Please fill in your full name, address line 1, and postcode.");
      return;
    }

    // Guard: postcode must be a valid London postcode
    if (!addressValid) {
      setError("Please enter a valid London postcode before completing your order.");
      return;
    }

    // Guard: Address Line 1 format verification
    const startsCorrectly = /^(\d|flat|floor|unit|apt|apartment|house|suite|no\.?\s|[0-9]+[a-zA-Z]?\s)/i.test(address.line1.trim());
    if (!startsCorrectly) {
      setError("Address line 1 must start with a house/building number or flat/unit (e.g. '42 High Street' or 'Flat 3B').");
      return;
    }

    setProcessing(true);
    setError("");

    try {
      const cardElement = elements.getElement(CardElement);
      if (!cardElement) {
        setError("Card details are missing. Please enter your card information.");
        setProcessing(false);
        return;
      }

      const { error: confirmError } = await stripe.confirmCardPayment(intent.clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: address.name,
            email: userEmail,
            phone: address.phone || undefined,
            address: {
              line1: address.line1,
              line2: address.line2 || undefined,
              city: address.city,
              postal_code: address.postcode.toUpperCase(),
              country: "GB",
            },
          },
        },
        return_url: `${window.location.origin}/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`,
      });

      if (confirmError) {
        setError(confirmError.message || "Payment processing failed. Please check card details.");
        setProcessing(false);
      } else {
        // 5.6: Snapshot the final shipping address into the order row.
        // This is the source-of-truth write — it runs before the
        // background account-save so the DB always has the address even
        // if the account-save fails.
        try {
          await apiFetch(`/orders/${intent.orderId}/shipping-address`, {
            method: "PATCH",
            body: JSON.stringify({
              name: address.name.trim(),
              line1: address.line1.trim(),
              line2: address.line2.trim() || undefined,
              city: address.city.trim() || "London",
              postcode: address.postcode.trim().toUpperCase(),
              country: "GB",
            }),
          });
        } catch {
          // Non-fatal: order proceeds; address will still be visible via
          // the Stripe PaymentIntent shipping object.
        }

        // Save new address to user account if requested or if no saved addresses exist yet
        if (selectedAddressId === "new" && (saveToAccount || savedAddresses.length === 0)) {
          try {
            await apiFetch("/auth/me/addresses", {
              method: "POST",
              body: JSON.stringify({
                type: "shipping",
                addressLine1: address.line1.trim(),
                addressLine2: address.line2.trim() || undefined,
                city: address.city.trim() || "London",
                postcode: address.postcode.trim().toUpperCase(),
                country: "GB",
                isDefault: savedAddresses.length === 0,
              }),
            });
          } catch {
            // Non-blocking background save
          }
        }

        try {
          await apiFetch(`/payments/confirm`, {
            method: "POST",
            body: JSON.stringify({ orderId: intent.orderId }),
          });
        } catch {
          // Webhook fallback
        }
        clearCheckoutIdempotencyKeys();
        router.push(`/checkout/success?orderId=${intent.orderId}&orderNumber=${intent.orderNumber}`);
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
                <BreadcrumbLink href="/treatments">Treatments</BreadcrumbLink>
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
            {/* ── 1. Order Items Review ── */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-extrabold text-ink-primary mb-6">1. Order Review</h2>

              <div className="divide-y divide-slate-100 mb-6">
                {intent.items.map((item, i) => (
                  <div key={i} className="py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-extrabold text-sm text-ink-primary">{item.productName}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-ink-muted">{item.variantName}</span>
                        {item.isPrescriptionOnly && <Badge variant="pom">POM</Badge>}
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
                  <span className="text-2xl font-extrabold text-ink-primary">£{total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* ── 2. Delivery Address ── */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-ink-primary">2. Delivery Address</h2>
                  <p className="text-xs text-ink-muted mt-0.5 flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-accent-brand" />
                    ExcelRx currently delivers within London &amp; Greater London only.
                  </p>
                </div>
                <Link
                  href="/account/addresses"
                  target="_blank"
                  className="text-xs font-bold text-accent-brand hover:underline self-start sm:self-auto"
                >
                  Manage Saved Addresses ↗
                </Link>
              </div>

              {/* Saved addresses selector */}
              {!loadingAddresses && savedAddresses.length > 0 && (
                <div className="mb-6 space-y-3">
                  <label className="block text-xs font-extrabold text-ink-primary uppercase tracking-wider">
                    Select Delivery Destination
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {savedAddresses.map((saved) => {
                      const isSelected = selectedAddressId === saved.id;
                      return (
                        <div
                          key={saved.id}
                          onClick={() => handleSelectSavedAddress(saved)}
                          className={`relative p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                            isSelected
                              ? "border-accent-brand bg-accent-brand/5 ring-2 ring-accent-brand/20 shadow-sm"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2">
                              <div
                                className={`size-4 rounded-full border flex items-center justify-center ${
                                  isSelected
                                    ? "border-accent-brand bg-accent-brand text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {isSelected && <div className="size-1.5 rounded-full bg-white" />}
                              </div>
                              <span className="text-xs font-extrabold text-ink-primary">
                                {saved.isDefault ? "Default Address" : "Saved Address"}
                              </span>
                            </div>
                            {saved.isDefault && (
                              <span className="px-2 py-0.5 rounded-full bg-accent-brand/10 text-accent-brand text-[9px] font-extrabold">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-ink-primary pl-6">
                            {saved.addressLine1}
                          </p>
                          {saved.addressLine2 && (
                            <p className="text-[11px] text-ink-secondary pl-6">
                              {saved.addressLine2}
                            </p>
                          )}
                          <p className="text-[11px] text-ink-muted pl-6">
                            {saved.city}, {saved.postcode}
                          </p>
                        </div>
                      );
                    })}

                    {/* New address card */}
                    <div
                      onClick={handleSelectNewAddress}
                      className={`relative p-4 rounded-2xl border border-dashed text-left cursor-pointer transition-all flex flex-col justify-center items-start ${
                        selectedAddressId === "new"
                          ? "border-accent-brand bg-accent-brand/5 ring-2 ring-accent-brand/20 shadow-sm"
                          : "border-slate-300 bg-white hover:border-accent-brand/50"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div
                          className={`size-4 rounded-full border flex items-center justify-center ${
                            selectedAddressId === "new"
                              ? "border-accent-brand bg-accent-brand text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {selectedAddressId === "new" && (
                            <div className="size-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <span className="text-xs font-extrabold text-ink-primary">
                          + Enter a Different Address
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-muted pl-6">
                        Deliver to a new London address
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Form fields for address */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-slate-100">
                {/* Full Name */}
                <div className="sm:col-span-2">
                  <AddressInput
                    id="delivery-name"
                    label="Full Recipient Name"
                    value={address.name}
                    onChange={updateAddress("name")}
                    placeholder="e.g. Jane Smith"
                    required
                    autoComplete="name"
                  />
                </div>

                {/* Postcode — full width, triggers auto-fill */}
                <div className="sm:col-span-2 sm:max-w-[14rem]">
                  <PostcodeField
                    value={address.postcode}
                    onChange={updateAddress("postcode")}
                    onLookupResult={handleLookupResult}
                  />
                </div>

                {/* Address Line 1 */}
                <div className="sm:col-span-2">
                  <AddressInput
                    id="address-line1"
                    label="Address Line 1"
                    value={address.line1}
                    onChange={handleLine1Change}
                    placeholder="e.g. 42 High Street, Flat 3B"
                    required
                    autoComplete="address-line1"
                    hint={line1Error || "Must include building/house number or flat/unit name."}
                  />
                  {line1Error && (
                    <p className="text-[11px] mt-1 font-semibold text-amber-600 flex items-center gap-1">
                      <AlertCircle className="size-3 shrink-0" />
                      <span>{line1Error}</span>
                    </p>
                  )}
                </div>

                {/* Address Line 2 */}
                <div className="sm:col-span-2">
                  <AddressInput
                    id="address-line2"
                    label="Address Line 2"
                    value={address.line2}
                    onChange={updateAddress("line2")}
                    placeholder="Apartment, suite, unit, building, floor (optional)"
                    autoComplete="address-line2"
                  />
                </div>

                {/* City — auto-filled from postcode lookup */}
                <AddressInput
                  id="address-city"
                  label="City / Borough"
                  value={address.city}
                  onChange={updateAddress("city")}
                  placeholder="London"
                  required
                  autoComplete="address-level2"
                  hint="Auto-filled from your London postcode"
                />

                {/* Phone */}
                <AddressInput
                  id="delivery-phone"
                  label="Contact Phone (optional)"
                  value={address.phone}
                  onChange={updateAddress("phone")}
                  placeholder="+44 7700 900123"
                  autoComplete="tel"
                  hint="Used for courier delivery notifications"
                />

                {/* Save address checkbox when entering a new address */}
                {selectedAddressId === "new" && (
                  <div className="sm:col-span-2 pt-2">
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-ink-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveToAccount}
                        onChange={(e) => setSaveToAccount(e.target.checked)}
                        className="size-4 rounded border-slate-300 text-accent-brand accent-accent-brand"
                      />
                      <span>Save this delivery address to my account for future orders</span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* ── 3. Card Payment ── */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-extrabold text-ink-primary mb-6">3. Card Payment</h2>
              <div className="p-4 rounded-2xl border border-slate-200 bg-surface-brand">
                <CardElement
                  options={{
                    hidePostalCode: true,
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

            {/* ── Pay Button ── */}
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
                <span>Pay £{total.toFixed(2)} &amp; Complete Order</span>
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
