import {
  getCatalogProduct,
} from "@/lib/api";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { optimizeImageUrl } from "@/lib/image";
import { ProductPurchase } from "@/components/product-purchase";
import { Badge } from "@excelrx/ui";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";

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
      title: product.name,
      description:
        product.description ??
        `Buy ${product.name} at ExcelRx, a GPhC-registered UK online pharmacy.`,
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
    (v: any) => (v.inv?.quantity ?? 0) > (v.inv?.lowStockThreshold ?? 0),
  );
  const anyLow = product.variants.some((v: any) => {
    const q = v.inv?.quantity ?? 0;
    const t = v.inv?.lowStockThreshold ?? 0;
    return q > 0 && q <= t;
  });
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
    brand: { "@type": "Brand", name: "ExcelRx" },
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
        name: product.category?.name ?? "Products",
        item: product.category?.slug
          ? `${SITE_URL}/products?category=${product.category.slug}`
          : `${SITE_URL}/products`,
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
    <div className="bg-surface-warm min-h-screen">
      <JsonLd data={productLd} />
      <JsonLd data={breadcrumbLd} />
      <div className="container-page py-8 sm:py-12">
        <nav className="flex items-center gap-2 text-sm text-text-secondary mb-8">
          <Link href="/products" className="hover:text-primary transition-colors">Products</Link>
          {product.category && (
            <>
              <svg className="w-4 h-4 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
              <Link href={`/products?category=${product.category.slug}`} className="hover:text-primary transition-colors">{product.category.name}</Link>
            </>
          )}
          <svg className="w-4 h-4 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          <span className="text-text-primary font-medium truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16">
          <div>
            <div className="relative aspect-square bg-gradient-to-br from-primary/5 to-secondary/10 rounded-2xl overflow-hidden shadow-card">
              {product.images[0] ? (
                <Image
                  src={optimizeImageUrl(product.images[0].url) ?? product.images[0].url}
                  alt={product.images[0].altText || product.name}
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <svg className="w-24 h-24 text-primary/15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="0.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                  </svg>
                </div>
              )}
            </div>
            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-2 mt-3">
                {product.images.map((img) => (
                  <div key={img.id} className="relative aspect-square bg-white rounded-xl overflow-hidden border border-gray-100">
                    <Image src={optimizeImageUrl(img.url) ?? img.url} alt={img.altText || ""} fill sizes="120px" className="object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="animate-fade-in-up">
            <div className="flex items-start gap-3 mb-3">
              <h1 className="font-display text-display-sm sm:text-display-md font-bold text-text-primary leading-tight">
                {product.name}
              </h1>
              {product.isPrescriptionOnly && <Badge variant="prescription" className="mt-1">POM</Badge>}
            </div>

            {stockStatus === "in-stock" && (
              <div className="flex items-center gap-1.5 text-success text-sm font-medium mb-4">
                <span className="w-2 h-2 rounded-full bg-success" /> In stock
              </div>
            )}
            {stockStatus === "low-stock" && (
              <div className="flex items-center gap-1.5 text-warning text-sm font-medium mb-4">
                <span className="w-2 h-2 rounded-full bg-warning" /> Low stock
              </div>
            )}
            {stockStatus === "out-of-stock" && (
              <div className="flex items-center gap-1.5 text-error text-sm font-medium mb-4">
                <span className="w-2 h-2 rounded-full bg-error" /> Out of stock
              </div>
            )}

            {product.description && (
              <p className="text-body-lg mb-6">{product.description}</p>
            )}

            {product.isPrescriptionOnly && (
              <div className="flex gap-3 p-4 bg-secondary/5 border border-secondary/15 rounded-xl mb-6">
                <svg className="w-5 h-5 text-secondary-dark flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-text-primary mb-0.5">Prescription only medicine</p>
                  <p className="text-sm text-text-secondary">You&apos;ll need to complete a free consultation with one of our UK-registered doctors before purchasing.</p>
                </div>
              </div>
            )}

            {product.variants.length > 0 ? (
              <ProductPurchase
                productSlug={product.slug}
                productName={product.name}
                isPrescriptionOnly={product.isPrescriptionOnly}
                treatmentSlug={product.treatmentSlug}
                imageUrl={product.images[0]?.url}
                variants={product.variants}
              />
            ) : (
              <div className="p-4 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-3">
                This product is currently unavailable.
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-gray-100 grid grid-cols-3 gap-4">
              {[
                { icon: "truck", label: "Next-day delivery" },
                { icon: "shield", label: "GPhC registered" },
                { icon: "lock", label: "Secure checkout" },
              ].map((item) => (
                <div key={item.label} className="text-center">
                  <div className="w-8 h-8 rounded-lg bg-primary/5 flex items-center justify-center mx-auto mb-1.5">
                    {item.icon === "truck" && (
                      <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" /></svg>
                    )}
                    {item.icon === "shield" && (
                      <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                    )}
                    {item.icon === "lock" && (
                      <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                    )}
                  </div>
                  <p className="text-xs text-text-muted">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
