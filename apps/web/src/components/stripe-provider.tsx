"use client";

import { ReactNode } from "react";
import { loadStripe, Stripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { useState, useEffect } from "react";

const stripePromise = (() => {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) return null;
  return loadStripe(key);
})();

export function StripeProvider({
  children,
  clientSecret,
  amount,
}: {
  children: ReactNode;
  clientSecret: string;
  amount: number;
}) {
  const [stripe, setStripe] = useState<Stripe | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!stripePromise) {
      setError(true);
      return;
    }
    stripePromise
      .then((s) => setStripe(s))
      .catch(() => setError(true));
  }, []);

  if (error) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <p className="text-text-primary font-semibold">Payment system is not configured</p>
          <p className="text-text-secondary text-sm mt-1">
            {!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
              ? "Missing NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY environment variable."
              : "Failed to initialize Stripe. Please check your configuration."}
          </p>
        </div>
      </div>
    );
  }

  if (!stripe || !clientSecret || amount <= 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
      </div>
    );
  }

  return (
    <Elements
      stripe={stripe}
      options={{
        clientSecret,
        appearance: {
          theme: "stripe",
          variables: {
            colorPrimary: "#1a5c3a",
            colorBackground: "#ffffff",
            colorText: "#1a1a1a",
            colorDanger: "#ef4444",
            fontFamily: "Inter, system-ui, sans-serif",
            borderRadius: "8px",
            spacingUnit: "4px",
          },
        },
      }}
    >
      {children}
    </Elements>
  );
}
