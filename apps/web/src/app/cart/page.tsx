"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { optimizeImageUrl } from "@/lib/image";
import { useRouter } from "next/navigation";
import { useCartStore, useCartHydrated } from "@/lib/cart-store";

const FREE_SHIPPING_THRESHOLD = 40;
const SHIPPING_FEE = 4.99;
const VAT_RATE = 0.2; // OTC rate (20%) — matches backend VAT_RATE_OTC

function money(n: number): string {
  return `£${n.toFixed(2)}`;
}

export default function CartPage() {
  const hydrated = useCartHydrated();
  const items = useCartStore((s) => s.items);
  const setQty = useCartStore((s) => s.setQty);
  const removeItem = useCartStore((s) => s.removeItem);
  const router = useRouter();

  if (!hydrated) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
      </div>
    );
  }

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const vatTotal = subtotal * VAT_RATE;
  const total = subtotal + shippingFee + vatTotal;

  if (items.length === 0) {
    return (
      <div className="min-h-[80vh] bg-surface-warm">
        <div className="container-page py-16">
          <div className="max-w-md mx-auto text-center bg-white rounded-2xl shadow-card p-10">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <h1 className="heading-md mb-2">Your cart is empty</h1>
            <p className="text-text-secondary mb-6">Browse our clinically-approved treatments and add them to your cart.</p>
            <Link href="/products" className="btn-primary">Shop Products</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-surface-warm">
      <div className="container-page py-10 sm:py-14">
        <h1 className="heading-lg mb-8">Your Cart</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {items.map((item) => (
              <div key={item.variantId} className="bg-white rounded-2xl shadow-card p-4 sm:p-5 flex gap-4">
                <div className="w-20 h-20 shrink-0 rounded-xl bg-gradient-to-br from-primary/5 to-secondary/10 overflow-hidden flex items-center justify-center">
                  {item.imageUrl ? (
                    <Image src={optimizeImageUrl(item.imageUrl) ?? item.imageUrl} alt={item.productName} width={80} height={80} className="w-full h-full object-cover" />
                  ) : (
                    <svg className="w-8 h-8 text-primary/20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <Link href={`/products/${item.productSlug}`} className="font-medium text-text-primary hover:text-primary transition-colors">
                    {item.productName}
                  </Link>
                  <p className="text-sm text-text-secondary">{item.variantName}</p>
                  <p className="text-sm font-medium text-primary mt-1">{money(item.unitPrice)}</p>
                </div>
                <div className="flex flex-col items-end justify-between">
                  <button
                    onClick={() => removeItem(item.variantId)}
                    className="text-xs text-text-muted hover:text-error transition-colors"
                  >
                    Remove
                  </button>
                  <div className="inline-flex items-center border border-gray-200 rounded-lg overflow-hidden mt-2">
                    <button
                      onClick={() => setQty(item.variantId, item.quantity - 1)}
                      className="w-8 h-8 flex items-center justify-center text-text-primary hover:bg-surface-warm"
                      aria-label="Decrease quantity"
                    >
                      &minus;
                    </button>
                    <span className="w-10 text-center text-text-primary font-medium">{item.quantity}</span>
                    <button
                      onClick={() => setQty(item.variantId, item.quantity + 1)}
                      className="w-8 h-8 flex items-center justify-center text-text-primary hover:bg-surface-warm"
                      aria-label="Increase quantity"
                      disabled={!!item.maxStock && item.quantity >= item.maxStock}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))}

            <Link href="/products" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              Continue shopping
            </Link>
          </div>

          <aside>
            <div className="bg-white rounded-2xl shadow-card p-6 lg:sticky lg:top-24">
              <h2 className="text-lg font-semibold text-text-primary mb-4">Order Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-text-secondary">
                  <span>Subtotal</span>
                  <span>{money(subtotal)}</span>
                </div>
                <div className="flex justify-between text-text-secondary">
                  <span>Shipping</span>
                  <span>{shippingFee === 0 ? "FREE" : money(shippingFee)}</span>
                </div>
                <div className="flex justify-between text-text-secondary">
                  <span>VAT (20%)</span>
                  <span>{money(vatTotal)}</span>
                </div>
              </div>
              <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-100">
                <span className="font-semibold text-text-primary">Total</span>
                <span className="text-lg font-bold text-primary">{money(total)}</span>
              </div>
              <button
                onClick={() => router.push("/checkout?cart=1")}
                className="btn-primary w-full text-lg py-4 mt-6"
              >
                Checkout
              </button>
              <p className="text-xs text-text-muted text-center mt-3">
                Secure checkout via Stripe. Medicines are non-returnable once dispensed.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
