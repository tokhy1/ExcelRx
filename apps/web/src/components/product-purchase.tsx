"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ArrowRight, ShieldCheck, Stethoscope } from "lucide-react";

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
  treatmentSlug,
  imageUrl,
  variants,
}: {
  productSlug: string;
  productName: string;
  isPrescriptionOnly?: boolean;
  treatmentSlug?: string | null;
  imageUrl?: string | null;
  variants: VariantOption[];
}) {
  const inStockVariants = variants.filter((v) => (v.inv?.quantity ?? 0) > 0);
  const [selectedId, setSelectedId] = useState(
    inStockVariants[0]?.variant.id || variants[0]?.variant.id || ""
  );
  const selected = variants.find((v) => v.variant.id === selectedId) || variants[0];
  const stock = selected?.inv?.quantity ?? 0;

  if (!selected) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-700 font-semibold mb-3">
        This medicine is currently unavailable.
      </div>
    );
  }

  const consultHref = treatmentSlug
    ? `/treatments/${treatmentSlug}/consult?variantId=${selected.variant.id}`
    : "/treatments";

  return (
    <div className="space-y-6">
      {/* Variant Selector */}
      {variants.length > 1 && (
        <div className="space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted">
            Select Dosage / Pack Size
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
        <span className="text-xs font-semibold text-ink-muted">
          (Includes doctor consultation & prescription)
        </span>
      </div>

      {/* Consultation CTA Action */}
      <div className="space-y-3">
        <Link
          href={consultHref}
          className="w-full flex items-center justify-center gap-2 rounded-full bg-primary-brand py-4 px-8 text-base font-bold text-surface-brand shadow-md transition-all hover:bg-accent-brand hover:text-ink-primary"
        >
          <Stethoscope className="size-5" />
          <span>Start Consultation for {productName}</span>
          <ArrowRight className="size-4" />
        </Link>
        <p className="text-xs text-ink-muted text-center flex items-center justify-center gap-1.5">
          <ShieldCheck className="size-3.5 text-accent-brand" />
          <span>Confidential online consultation reviewed by a GMC-registered UK doctor</span>
        </p>
      </div>
    </div>
  );
}
