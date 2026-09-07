import { getCatalogProduct } from "@/lib/api";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageWithFallback } from "@/components/image-with-fallback";
import { optimizeImageUrl } from "@/lib/image";
import { ProductPurchase } from "@/components/product-purchase";
import {
  Badge,
  SafetyStrip,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@excelrx/ui";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { Truck, ShieldCheck, Lock, Pill, AlertTriangle } from "lucide-react";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getCatalogProduct(slug);
    if (!product) return {};
    return {
      title: `${product.name} — UK Online Pharmacy`,
      description:
        product.description ??
        `Buy ${product.name} at Excel Rx, a GPhC-registered UK online pharmacy.`,
      alternates: { canonical: `/products/${slug}` },
    };
  } catch {
    return {};
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let product;
  try {
    product = await getCatalogProduct(slug);
  } catch {
    notFound();
  }

  const anyInStock = product.variants.some(
    (v: { inv?: { quantity?: number; lowStockThreshold?: number } | null }) =>
      (v.inv?.quantity ?? 0) > (v.inv?.lowStockThreshold ?? 0)
  );
  const anyLow = product.variants.some(
    (v: { inv?: { quantity?: number; lowStockThreshold?: number } | null }) => {
      const q = v.inv?.quantity ?? 0;
      const t = v.inv?.lowStockThreshold ?? 0;
      return q > 0 && q <= t;
    }
  );
  const stockStatus =
    product.variants.length === 0
      ? "out-of-stock"
      : anyInStock
      ? "in-stock"
      : anyLow
      ? "low-stock"
      : "out-of-stock";

  const productImage = product.images?.[0]?.url;
  const productPriceRaw = product.variants?.[0]?.variant?.price;
  const productPrice = (() => {
    const n = parseFloat(productPriceRaw ?? "");
    return isNaN(n) ? "0.00" : n;
  })();
  const productAvailability =
    stockStatus === "out-of-stock"
      ? "https://schema.org/OutOfStock"
      : "https://schema.org/InStock";

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? "",
    ...(productImage ? { image: productImage } : {}),
    brand: { "@type": "Brand", name: "Excel Rx" },
    offers: {
      "@type": "Offer",
      priceCurrency: "GBP",
      price: productPrice,
      availability: productAvailability,
      url: `${SITE_URL}/products/${product.slug}`,
    },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Treatments",
        item: `${SITE_URL}/treatments`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: `${SITE_URL}/products/${product.slug}`,
      },
    ],
  };

  return (
    <>
      <JsonLd data={productLd} />
      <JsonLd data={breadcrumbLd} />

      <section className="bg-surface-brand pt-36 pb-12 sm:pt-40 sm:pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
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
                <BreadcrumbPage>{product.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
            {/* Left: Product Images */}
            <div className="space-y-4">
              <div className="relative aspect-square bg-surface-light rounded-3xl overflow-hidden border border-slate-200 shadow-sm flex items-center justify-center p-8">
                {product.images && product.images[0] ? (
                  <ImageWithFallback
                    src={optimizeImageUrl(product.images[0].url) ?? product.images[0].url}
                    alt={product.images[0].altText || product.name}
                    fill
                    priority
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-contain p-8"
                    fallback={
                      <div className="flex h-full w-full items-center justify-center">
                        <div className="size-24 rounded-full bg-slate-100 flex items-center justify-center text-ink-muted">
                          <Pill className="size-12 text-accent-brand/50" />
                        </div>
                      </div>
                    }
                  />
                ) : (
                  <div className="size-24 rounded-full bg-slate-100 flex items-center justify-center text-ink-muted">
                    <Pill className="size-12 text-accent-brand/50" />
                  </div>
                )}
                <div className="absolute top-4 left-4">
                  <Badge variant={product.isPrescriptionOnly ? "pom" : "otc"}>
                    {product.isPrescriptionOnly ? "Prescription Only" : "Pharmacy Medicine"}
                  </Badge>
                </div>
              </div>

              {product.images && product.images.length > 1 && (
                <div className="grid grid-cols-4 gap-3">
                  {product.images.map((img: { id: string; url: string; altText?: string | null }) => (
                    <div
                      key={img.id}
                      className="relative aspect-square bg-surface-light rounded-2xl overflow-hidden border border-slate-200 p-2"
                    >
                      <ImageWithFallback
                        src={optimizeImageUrl(img.url) ?? img.url}
                        alt={img.altText || product.name}
                        fill
                        sizes="120px"
                        className="object-contain p-2"
                        fallback={
                          <div className="flex h-full w-full items-center justify-center bg-slate-50">
                            <Pill className="size-6 text-accent-brand/40" />
                          </div>
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Product Details & Purchase Card */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
                    {product.category?.name || "Licensed Medicine"}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1 leading-tight">
                    {product.name}
                  </h1>
                </div>
              </div>

              {/* Stock Status Badge */}
              <div className="mb-6">
                {stockStatus === "in-stock" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                    <span className="size-2 rounded-full bg-emerald-500" /> In Stock &bull; Dispatched in 24h
                  </span>
                )}
                {stockStatus === "low-stock" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold border border-amber-200">
                    <span className="size-2 rounded-full bg-amber-500" /> Low Stock &bull; Limited Quantity Available
                  </span>
                )}
                {stockStatus === "out-of-stock" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold border border-red-200">
                    <span className="size-2 rounded-full bg-red-500" /> Temporarily Out of Stock
                  </span>
                )}
              </div>

              {product.description && (
                <p className="text-sm leading-relaxed text-ink-secondary mb-8">
                  {product.description}
                </p>
              )}

              {product.isPrescriptionOnly && (
                <div className="flex gap-3 p-4 bg-accent-brand/5 border border-accent-brand/20 rounded-2xl mb-8">
                  <AlertTriangle className="size-5 text-accent-brand shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed text-ink-secondary">
                    <strong className="text-ink-primary block font-bold">Prescription Only Medicine (POM)</strong>
                    This medication requires a confidential online clinical consultation reviewed by a UK-registered doctor before supply.
                  </div>
                </div>
              )}

              {/* Product Purchase Interaction Component */}
              {product.variants.length > 0 ? (
                <ProductPurchase
                  productSlug={product.slug}
                  productName={product.name}
                  isPrescriptionOnly={product.isPrescriptionOnly}
                  treatmentSlug={product.treatmentSlug}
                  imageUrl={product.images?.[0]?.url}
                  variants={product.variants}
                />
              ) : (
                <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-700 font-semibold mb-3">
                  This product is currently unavailable.
                </div>
              )}

              {/* Trust Indicators */}
              <div className="mt-10 pt-6 border-t border-slate-100 grid grid-cols-3 gap-4 text-center">
                <div className="space-y-1">
                  <div className="size-8 rounded-xl bg-accent-brand/10 text-accent-brand flex items-center justify-center mx-auto">
                    <Truck className="size-4" />
                  </div>
                  <p className="text-[11px] font-bold text-ink-primary">Tracked Delivery</p>
                  <p className="text-[10px] text-ink-muted">Plain Packaging</p>
                </div>
                <div className="space-y-1">
                  <div className="size-8 rounded-xl bg-accent-brand/10 text-accent-brand flex items-center justify-center mx-auto">
                    <ShieldCheck className="size-4" />
                  </div>
                  <p className="text-[11px] font-bold text-ink-primary">GPhC Registered</p>
                  <p className="text-[10px] text-ink-muted">Cardiff Pharmacy</p>
                </div>
                <div className="space-y-1">
                  <div className="size-8 rounded-xl bg-accent-brand/10 text-accent-brand flex items-center justify-center mx-auto">
                    <Lock className="size-4" />
                  </div>
                  <p className="text-[11px] font-bold text-ink-primary">Secure Checkout</p>
                  <p className="text-[10px] text-ink-muted">256-bit SSL</p>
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
