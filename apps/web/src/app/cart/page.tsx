"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { optimizeImageUrl } from "@/lib/image";
import { useRouter } from "next/navigation";
import { useCartStore, useCartHydrated } from "@/lib/cart-store";
import { SectionHeading, SafetyStrip, Button } from "@excelrx/ui";
import { ShoppingBag, ArrowRight, Trash2, Plus, Minus, ShieldCheck, Truck, Lock } from "lucide-react";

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
      <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
        <div className="text-center space-y-3">
          <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
          <p className="text-sm font-semibold text-ink-muted">Loading your basket...</p>
        </div>
      </div>
    );
  }

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const vatTotal = subtotal * VAT_RATE;
  const total = subtotal + shippingFee + vatTotal;
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const shippingProgress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  if (items.length === 0) {
    return (
      <>
        <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[65vh] flex items-center">
          <div className="mx-auto max-w-xl px-4 text-center">
            <div className="size-20 rounded-full bg-accent-brand/10 text-accent-brand flex items-center justify-center mx-auto mb-6">
              <ShoppingBag className="size-10" />
            </div>
            <h1 className="text-2xl font-extrabold text-ink-primary sm:text-3xl">Your basket is empty</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Explore our doctor-reviewed treatments or authentic over-the-counter pharmacy medicines.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/treatments"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-primary-brand px-7 py-3 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-colors"
              >
                Explore Treatments
              </Link>
              <Link
                href="/products"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border-2 border-slate-300 px-7 py-3 text-sm font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-colors"
              >
                Browse Medicines
              </Link>
            </div>
          </div>
        </section>

        <SafetyStrip />
      </>
    );
  }

  return (
    <>
      <section className="bg-surface-brand pt-40 pb-12 sm:pt-44 sm:pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Shopping Basket"
            as="h1"
            title="Review your basket"
            intro="Review your selected medicines and proceed to our secure, doctor-reviewed checkout."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Basket Items List */}
            <div className="lg:col-span-2 space-y-4">
              {/* Free Shipping Meter */}
              <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold mb-2">
                  <span className="text-ink-primary">
                    {amountToFreeShipping === 0
                      ? "🎉 You qualify for FREE UK Tracked Delivery!"
                      : `Add ${money(amountToFreeShipping)} more to qualify for FREE delivery`}
                  </span>
                  <span className="text-accent-brand">{Math.round(shippingProgress)}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent-brand transition-all duration-500"
                    style={{ width: `${shippingProgress}%` }}
                  />
                </div>
              </div>

              {items.map((item) => (
                <div
                  key={item.variantId}
                  className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
                >
                  <div className="flex items-center gap-5 min-w-0">
                    <div className="size-20 shrink-0 rounded-2xl bg-surface-brand border border-slate-100 overflow-hidden flex items-center justify-center p-2">
                      {item.imageUrl ? (
                        <Image
                          src={optimizeImageUrl(item.imageUrl) ?? item.imageUrl}
                          alt={item.productName}
                          width={70}
                          height={70}
                          className="object-contain"
                        />
                      ) : (
                        <ShoppingBag className="size-8 text-accent-brand/40" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/products/${item.productSlug}`}
                        className="font-extrabold text-base text-ink-primary hover:text-accent-brand transition-colors block truncate"
                      >
                        {item.productName}
                      </Link>
                      <p className="text-xs text-ink-muted mt-0.5">{item.variantName}</p>
                      <p className="text-sm font-extrabold text-accent-brand mt-1">
                        {money(item.unitPrice)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto">
                    {/* Stepper */}
                    <div className="inline-flex items-center rounded-full border border-slate-200 bg-surface-brand p-1">
                      <button
                        type="button"
                        onClick={() => setQty(item.variantId, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="size-8 rounded-full flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-extrabold text-ink-primary">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(item.variantId, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="size-8 rounded-full flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>

                    <div className="text-right min-w-[70px]">
                      <span className="text-base font-extrabold text-ink-primary block">
                        {money(item.unitPrice * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        className="text-[11px] font-bold text-red-500 hover:text-red-700 transition-colors inline-flex items-center gap-1 mt-1"
                      >
                        <Trash2 className="size-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary Card */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm lg:sticky lg:top-28 space-y-6">
              <h2 className="text-xl font-extrabold text-ink-primary pb-4 border-b border-slate-100">
                Order Summary
              </h2>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between text-ink-secondary">
                  <span>Subtotal</span>
                  <span className="font-bold text-ink-primary">{money(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-ink-secondary">
                  <span>Tracked Delivery</span>
                  <span className="font-bold text-ink-primary">
                    {shippingFee === 0 ? (
                      <span className="text-emerald-600 font-extrabold uppercase text-xs">Free</span>
                    ) : (
                      money(shippingFee)
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between text-ink-secondary">
                  <span>Estimated VAT (20%)</span>
                  <span className="font-bold text-ink-primary">{money(vatTotal)}</span>
                </div>
                <div className="pt-4 border-t border-slate-100 flex items-baseline justify-between">
                  <span className="text-base font-extrabold text-ink-primary">Total</span>
                  <span className="text-2xl font-extrabold text-ink-primary">{money(total)}</span>
                </div>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => router.push("/checkout?cart=1")}
                className="w-full justify-center"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="size-4 ml-1" />
              </Button>

              <div className="pt-6 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  <Truck className="size-4 text-accent-brand shrink-0" />
                  <span>Discreet Royal Mail / DPD Tracked Shipping</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  <ShieldCheck className="size-4 text-accent-brand shrink-0" />
                  <span>Dispensed by GPhC Registered Pharmacy #9013248</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  <Lock className="size-4 text-accent-brand shrink-0" />
                  <span>256-bit Encrypted SSL Checkout</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
