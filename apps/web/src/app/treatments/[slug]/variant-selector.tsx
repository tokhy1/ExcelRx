"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import Link from "next/link";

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
        <div className="h-6 bg-gray-200 rounded-lg w-48 mb-5" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-gray-200 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (variants.length === 0) {
    return (
      <div>
        <Link
          href={`/treatments/${slug}/consult`}
          className="btn-primary text-base px-8 py-3.5 mb-3 inline-flex"
        >
          Start Free Online Consultation
        </Link>
        <p className="text-sm text-text-muted">
          Free, confidential, and no obligation. Reviewed by UK-registered doctors.
        </p>
      </div>
    );
  }

  return (
    <div className="mb-8">
      <h2 className="font-display text-lg font-semibold text-text-primary mb-5">
        Choose your option
      </h2>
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
              onClick={() => setSelectedVariantId(variant.id)}
              className={`relative p-4 rounded-xl border-2 text-left transition-all ${
                isSelected
                  ? "border-primary bg-primary/5 shadow-soft"
                  : "border-gray-200 hover:border-gray-300 bg-white"
              }`}
            >
              {isSelected && (
                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              )}
              <p className="text-xs text-text-muted mb-1">{variant.productName}</p>
              <p className="font-medium text-text-primary mb-1">{label || variant.sku}</p>
              <p className="text-lg font-bold text-primary">£{displayPrice.toFixed(2)}</p>
              {displayCompareAtPrice !== null && displayCompareAtPrice > displayPrice && (
                <p className="text-sm text-text-muted line-through">£{displayCompareAtPrice.toFixed(2)}</p>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-6">
        {variants.some((v) => v.isPrescriptionOnly) ? (
          <Link
            href={`/treatments/${slug}/consult?variantId=${selectedVariantId}`}
            className="btn-primary text-base px-8 py-3.5 mb-3 inline-flex"
          >
            Start Free Consultation
          </Link>
        ) : (
          <Link
            href={`/checkout?variantId=${selectedVariantId}`}
            className="btn-primary text-base px-8 py-3.5 mb-3 inline-flex"
          >
            Buy Now
          </Link>
        )}
        <p className="text-sm text-text-muted">
          Free, confidential, and no obligation. Reviewed by UK-registered doctors.
        </p>
      </div>
    </div>
  );
}
