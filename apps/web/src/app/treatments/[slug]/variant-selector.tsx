"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import Link from "next/link";
import { Check, ArrowRight, ShieldCheck } from "lucide-react";

interface Variant {
  id: string;
  productId: string;
  sku: string;
  strength: string | null;
  packSize: string | null;
  price: string;
  compareAtPrice: string | null;
  status: string;
  productName: string;
  isPrescriptionOnly?: boolean;
}

export function VariantSelector({ productSlugs, slug }: { productSlugs: string[]; slug: string }) {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (productSlugs.length === 0) {
      setLoading(false);
      return;
    }
    loadVariants();
  }, [productSlugs]);

  const loadVariants = async () => {
    try {
      const allVariants: Variant[] = [];
      for (const productSlug of productSlugs) {
        try {
          const productDetail = await apiFetch<any>(`/catalog/products/${productSlug}`);
          const productVariants = productDetail.variants?.map((v: any) => v.variant) || [];
          const activeVariants = productVariants.filter((v: Variant) => v.status === "active");
          for (const v of activeVariants) {
            allVariants.push({
              ...v,
              productName: productDetail.name,
              isPrescriptionOnly: productDetail.isPrescriptionOnly,
            });
          }
        } catch {
          continue;
        }
      }
      const sorted = [...allVariants].sort((a, b) => {
        const priceA = parseFloat(a.price);
        const priceB = parseFloat(b.price);
        return (isNaN(priceA) ? 0 : priceA) - (isNaN(priceB) ? 0 : priceB);
      });
      setVariants(sorted);
      const firstVariant = sorted[0];
      if (firstVariant) {
        setSelectedVariantId(firstVariant.id);
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="mb-8 animate-pulse">
        <div className="h-6 bg-slate-200 rounded-full w-48 mb-5" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (variants.length === 0) {
    return (
      <div className="p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-sm">
        <h3 className="text-xl font-extrabold text-ink-primary mb-2">Ready to start?</h3>
        <p className="text-sm text-ink-secondary mb-6">
          Complete our confidential online medical questionnaire to get doctor-approved treatment.
        </p>
        <Link
          href={`/treatments/${slug}/consult`}
          className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-8 py-3.5 text-base font-bold text-surface-brand shadow-md transition-all hover:bg-accent-brand hover:text-ink-primary"
        >
          <span>Start Consultation</span>
          <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-sm mb-12">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
            Select Dosage / Pack Size
          </span>
          <h2 className="text-xl font-extrabold text-ink-primary mt-1">
            Choose your preferred option
          </h2>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-ink-muted">
          <ShieldCheck className="size-4 text-accent-brand" />
          <span>GMC Doctor Reviewed</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {variants.map((variant) => {
          const isSelected = selectedVariantId === variant.id;
          const label = [variant.strength, variant.packSize].filter(Boolean).join(" — ");
          const price = parseFloat(variant.price);
          const displayPrice = isNaN(price) ? 0 : price;
          const compareAtPrice = variant.compareAtPrice ? parseFloat(variant.compareAtPrice) : null;
          const displayCompareAtPrice = compareAtPrice !== null && !isNaN(compareAtPrice) ? compareAtPrice : null;

          return (
            <button
              key={variant.id}
              type="button"
              onClick={() => setSelectedVariantId(variant.id)}
              className={`relative p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                isSelected
                  ? "border-accent-brand bg-accent-brand/5 shadow-sm"
                  : "border-slate-200 hover:border-slate-300 bg-surface-light"
              }`}
            >
              {isSelected && (
                <div className="absolute top-3 right-3 size-5 rounded-full bg-accent-brand text-ink-primary flex items-center justify-center">
                  <Check className="size-3 stroke-[3]" />
                </div>
              )}
              <p className="text-xs font-semibold text-ink-muted mb-1 truncate">{variant.productName}</p>
              <p className="font-extrabold text-ink-primary text-sm mb-2">{label || variant.sku}</p>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-extrabold text-ink-primary">£{displayPrice.toFixed(2)}</span>
                {displayCompareAtPrice !== null && displayCompareAtPrice > displayPrice && (
                  <span className="text-xs text-ink-muted line-through">£{displayCompareAtPrice.toFixed(2)}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-ink-muted">
            All consultations are assessed by a named GMC-registered UK doctor.
          </p>
        </div>
        <Link
          href={`/treatments/${slug}/consult?variantId=${selectedVariantId}`}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand px-8 py-3.5 text-base font-bold text-surface-brand shadow-md transition-all hover:bg-accent-brand hover:text-ink-primary"
        >
          <span>Start Consultation</span>
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}
