"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/cart-store";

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

function variantLabel(v: VariantOption["variant"]): string {
  return [v.strength, v.packSize, v.sku].filter(Boolean).join(" ");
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
      <>
        <Link
          href={treatmentSlug ? `/treatments/${treatmentSlug}/consult` : "/treatments"}
          className="btn-primary w-full text-base py-3.5 mb-3 text-center block"
        >
          Start Free Consultation
        </Link>
        <p className="text-xs text-text-muted text-center">
          Free consultation, no obligation. Approved by UK-registered doctors.
        </p>
      </>
    );
  }

  const inStockVariants = variants.filter((v) => (v.inv?.quantity ?? 0) > 0);
  const [selectedId, setSelectedId] = useState(
    inStockVariants[0]?.variant.id || variants[0]?.variant.id || "",
  );
  const selected = variants.find((v) => v.variant.id === selectedId) || variants[0];
  const stock = selected?.inv?.quantity ?? 0;
  const lowThreshold = selected?.inv?.lowStockThreshold ?? 0;
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (!selected) {
    return (
      <div className="p-4 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-3">
        This product is currently unavailable.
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
      effectiveQty,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  const handleBuyNow = () => {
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
      effectiveQty,
    );
    router.push("/checkout?cart=1");
  };

  return (
    <div className="space-y-4">
      {/* Variant selector */}
      <div>
        <h3 className="font-display text-sm font-semibold text-text-primary uppercase tracking-wider mb-2">
          Available Options
        </h3>
        <div className="space-y-2">
          {variants.map(({ variant, inv }) => {
            const vStock = inv?.quantity ?? 0;
            const vAvailable = vStock > 0;
            const isSelected = variant.id === selectedId;
            return (
              <button
                type="button"
                key={variant.id}
                onClick={() => { setSelectedId(variant.id); setQty(1); }}
                className={`w-full flex items-center justify-between p-4 rounded-xl border text-left transition-all ${
                  isSelected
                    ? "border-primary ring-1 ring-primary/30 bg-primary/5"
                    : vAvailable
                      ? "border-gray-200 hover:border-primary/40"
                      : "border-gray-100 opacity-50 cursor-not-allowed"
                }`}
                disabled={!vAvailable}
              >
                <div>
                  <p className="font-medium text-text-primary">{variantLabel(variant)}</p>
                  <p className="text-xs text-text-muted mt-0.5">
                    {vAvailable
                      ? (inv && vStock <= lowThreshold ? `Only ${vStock} left` : "In stock")
                      : "Out of stock"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-primary">
                    &pound;{(() => { const val = parseFloat(variant.price); return isNaN(val) ? "0.00" : val.toFixed(2); })()}
                  </p>
                  {variant.compareAtPrice && (
                    <p className="text-sm text-text-muted line-through">
                      &pound;{(() => { const val = parseFloat(variant.compareAtPrice); return isNaN(val) ? "0.00" : val.toFixed(2); })()}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quantity + actions */}
      {available ? (
        <>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-text-primary">Quantity</span>
            <div className="inline-flex items-center border border-gray-200 rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-10 h-10 flex items-center justify-center text-text-primary hover:bg-surface-warm"
                aria-label="Decrease quantity"
              >
                &minus;
              </button>
              <span className="w-12 text-center text-text-primary font-medium">{effectiveQty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(stock, q + 1))}
                className="w-10 h-10 flex items-center justify-center text-text-primary hover:bg-surface-warm"
                aria-label="Increase quantity"
                disabled={effectiveQty >= stock}
              >
                +
              </button>
            </div>
            <span className="text-xs text-text-muted">{stock} in stock</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleAdd}
              className="btn-outline flex-1 text-base py-3.5"
            >
              {added ? "Added ✓" : "Add to Cart"}
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              className="btn-primary flex-1 text-base py-3.5"
            >
              Buy Now
            </button>
          </div>

          {added && (
            <div className="flex items-center justify-between p-3 bg-success/10 border border-success/20 rounded-xl text-sm text-success">
              <span>Added to your cart.</span>
              <Link href="/cart" className="font-medium underline">View cart</Link>
            </div>
          )}
        </>
      ) : (
        <div className="p-4 bg-error/10 border border-error/20 rounded-xl text-sm text-error">
          This product is out of stock.
        </div>
      )}
    </div>
  );
}
