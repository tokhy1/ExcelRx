"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/cart-store";
import { Button } from "@excelrx/ui";
import { Check, ShoppingCart, ArrowRight, Plus, Minus, ShieldCheck } from "lucide-react";

interface VariantOption {
  variant: {
    id: string;
    sku: string;
    strength: string | null;
    packSize: string | null;
    price: string;
    compareAtPrice: string | null;
  };
  inv: { id: string; variantId: string; quantity: number; lowStockThreshold: number } | null;
}

function variantName(v: VariantOption["variant"]): string {
  return v.strength ? `${v.strength} — ${v.packSize || ""}` : (v.packSize || v.sku);
}

export function ProductPurchase({
  productSlug,
  productName,
  isPrescriptionOnly,
  treatmentSlug,
  imageUrl,
  variants,
}: {
  productSlug: string;
  productName: string;
  isPrescriptionOnly: boolean;
  treatmentSlug?: string | null;
  imageUrl?: string | null;
  variants: VariantOption[];
}) {
  const router = useRouter();
  const addItem = useCartStore((s) => s.addItem);

  // Prescription-only routes to the consultation flow (compliance: HMR 2012 / MHRA).
  if (isPrescriptionOnly) {
    return (
      <div className="space-y-4">
        <Link
          href={treatmentSlug ? `/treatments/${treatmentSlug}/consult` : "/treatments"}
          className="w-full flex items-center justify-center gap-2 rounded-full bg-primary-brand py-4 px-8 text-base font-bold text-surface-brand shadow-md transition-all hover:bg-accent-brand hover:text-ink-primary"
        >
          <span>Start Free Consultation</span>
          <ArrowRight className="size-4" />
        </Link>
        <p className="text-xs text-ink-muted text-center flex items-center justify-center gap-1.5">
          <ShieldCheck className="size-3.5 text-accent-brand" />
          <span>Consultation is reviewed by a GMC-registered UK doctor</span>
        </p>
      </div>
    );
  }

  const inStockVariants = variants.filter((v) => (v.inv?.quantity ?? 0) > 0);
  const [selectedId, setSelectedId] = useState(
    inStockVariants[0]?.variant.id || variants[0]?.variant.id || ""
  );
  const selected = variants.find((v) => v.variant.id === selectedId) || variants[0];
  const stock = selected?.inv?.quantity ?? 0;
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (!selected) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-700 font-semibold mb-3">
        This medicine is currently out of stock.
      </div>
    );
  }

  const available = stock > 0;
  const effectiveQty = Math.max(1, Math.min(qty, stock || 1));

  const handleAdd = () => {
    if (!available) return;
    addItem(
      {
        variantId: selected.variant.id,
        productSlug,
        productName,
        variantName: variantName(selected.variant),
        unitPrice: Number(selected.variant.price),
        isPrescriptionOnly: false,
        imageUrl,
        maxStock: stock,
      },
      effectiveQty
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  const handleBuyNow = () => {
    if (!available) return;
    handleAdd();
    router.push("/checkout");
  };

  return (
    <div className="space-y-6">
      {/* Variant Selector */}
      {variants.length > 1 && (
        <div className="space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted">
            Select Option / Pack Size
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {variants.map((v) => {
              const isSelected = v.variant.id === selectedId;
              const vStock = v.inv?.quantity ?? 0;
              const vDisabled = vStock <= 0;
              const label = variantName(v.variant);

              return (
                <button
                  key={v.variant.id}
                  type="button"
                  disabled={vDisabled}
                  onClick={() => setSelectedId(v.variant.id)}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? "border-accent-brand bg-accent-brand/5 shadow-xs"
                      : vDisabled
                      ? "opacity-50 border-slate-200 bg-slate-50 cursor-not-allowed"
                      : "border-slate-200 hover:border-slate-300 bg-surface-light"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-ink-primary">{label}</p>
                    <p className="text-xs text-ink-muted">£{Number(v.variant.price).toFixed(2)}</p>
                  </div>
                  {isSelected && (
                    <div className="size-5 rounded-full bg-accent-brand text-ink-primary flex items-center justify-center">
                      <Check className="size-3 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Display */}
      <div className="flex items-baseline gap-3">
        <span className="text-3xl font-extrabold text-ink-primary">
          £{Number(selected.variant.price).toFixed(2)}
        </span>
        {selected.variant.compareAtPrice && Number(selected.variant.compareAtPrice) > Number(selected.variant.price) && (
          <span className="text-base text-ink-muted line-through">
            £{Number(selected.variant.compareAtPrice).toFixed(2)}
          </span>
        )}
      </div>

      {/* Quantity & Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
        {/* Stepper */}
        <div className="inline-flex items-center rounded-full border border-slate-200 bg-surface-light p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={!available || effectiveQty <= 1}
            aria-label="Decrease quantity"
            className="size-9 rounded-full flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-slate-100 disabled:opacity-30 transition-colors"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-10 text-center text-sm font-extrabold text-ink-primary">
            {effectiveQty}
          </span>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(stock, q + 1))}
            disabled={!available || effectiveQty >= stock}
            aria-label="Increase quantity"
            className="size-9 rounded-full flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-slate-100 disabled:opacity-30 transition-colors"
          >
            <Plus className="size-4" />
          </button>
        </div>

        {/* Add to Cart Button */}
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={!available}
          onClick={handleAdd}
          className="flex-1"
        >
          {added ? (
            <>
              <Check className="size-4 text-emerald-600 mr-1" />
              <span>Added to Cart!</span>
            </>
          ) : (
            <>
              <ShoppingCart className="size-4 mr-1" />
              <span>Add to Cart</span>
            </>
          )}
        </Button>

        {/* Buy Now Button */}
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={!available}
          onClick={handleBuyNow}
          className="flex-1"
        >
          <span>Buy Now</span>
          <ArrowRight className="size-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}
