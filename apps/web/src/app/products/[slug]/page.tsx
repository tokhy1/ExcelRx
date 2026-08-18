import {
  getCatalogProduct,
  getCatalogProductReviews,
  type ProductReviewsResponse,
} from "@/lib/api";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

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

  let reviews: ProductReviewsResponse = { items: [], total: 0, averageRating: 0 };
  try {
    reviews = await getCatalogProductReviews(product.id);
  } catch {
    reviews = { items: [], total: 0, averageRating: 0 };
  }

  const totalStock = product.variants.reduce((sum: number, v: any) => sum + (v.inv?.quantity || 0), 0);
  const stockStatus = totalStock > 10 ? "in-stock" : totalStock > 0 ? "low-stock" : "out-of-stock";

  return (
    <div className="bg-surface-warm min-h-screen">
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
            <div className="aspect-square bg-gradient-to-br from-primary/5 to-secondary/10 rounded-2xl overflow-hidden shadow-card">
              {product.images[0] ? (
                <img
                  src={product.images[0].url}
                  alt={product.images[0].altText || product.name}
                  className="w-full h-full object-cover"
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
                  <div key={img.id} className="aspect-square bg-white rounded-xl overflow-hidden border border-gray-100">
                    <img src={img.url} alt={img.altText || ""} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-start gap-3 mb-3">
              <h1 className="font-display text-display-sm sm:text-display-md font-bold text-text-primary leading-tight">
                {product.name}
              </h1>
              {product.isPrescriptionOnly && <span className="badge-pom mt-1">POM</span>}
            </div>

            {reviews.total > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-text-secondary mb-4">
                <RatingStars rating={reviews.averageRating} />
                <span className="font-medium text-text-primary">{reviews.averageRating.toFixed(1)}</span>
                <span>
                  ({reviews.total} {reviews.total === 1 ? "review" : "reviews"})
                </span>
              </div>
            )}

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

            {product.variants.length > 0 && (
              <div className="space-y-3 mb-8">
                <h3 className="font-display text-sm font-semibold text-text-primary uppercase tracking-wider mb-4">
                  Available Options
                </h3>
                {product.variants.map(({ variant, inv }: any) => {
                  const available = inv?.quantity > 0;
                  return (
                    <div
                      key={variant.id}
                      className={`flex items-center justify-between p-4 rounded-xl border transition-all cursor-pointer ${
                        available
                          ? "border-gray-200 hover:border-primary/40 hover:shadow-soft"
                          : "border-gray-100 opacity-50"
                      }`}
                    >
                      <div>
                        <p className="font-medium text-text-primary">
                          {[variant.strength, variant.packSize, variant.sku].filter(Boolean).join(" ")}
                        </p>
                        <p className="text-xs text-text-muted mt-0.5">
                          {available ? (inv.quantity <= inv.lowStockThreshold ? `Only ${inv.quantity} left` : "In stock") : "Out of stock"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-primary">
                          &pound;{(() => { const val = parseFloat(variant.price); return isNaN(val) ? "0.00" : val.toFixed(2); })()}
                        </p>
                        {variant.compareAtPrice && (
                          <p className="text-sm text-text-muted line-through">
                            &pound;{(() => { const val = parseFloat(variant.compareAtPrice); return isNaN(val) ? "0.00" : val.toFixed(2); })()}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {product.isPrescriptionOnly ? (
              <Link
                href={`/treatments/${product.slug}/consult`}
                className="btn-primary w-full text-base py-3.5 mb-3 text-center block"
              >
                Start Free Consultation
              </Link>
            ) : (
              <Link
                href={`/checkout?variantId=${product.variants[0]?.variant?.id || ""}&quantity=1`}
                className="btn-primary w-full text-base py-3.5 mb-3 text-center block"
              >
                Add to Cart
              </Link>
            )}
            {product.isPrescriptionOnly && (
              <p className="text-xs text-text-muted text-center">
                Free consultation, no obligation. Approved by UK-registered doctors.
              </p>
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

        <section className="mt-12 lg:mt-16 pt-8 border-t border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-text-primary">Customer reviews</h2>
              <p className="text-sm text-text-secondary mt-1">
                {reviews.total > 0
                  ? `Based on ${reviews.total} ${reviews.total === 1 ? "approved review" : "approved reviews"}`
                  : "No reviews yet"}
              </p>
            </div>
            {reviews.total > 0 && (
              <div className="flex items-center gap-3">
                <RatingStars rating={reviews.averageRating} sizeClassName="w-5 h-5" />
                <span className="font-display text-2xl font-bold text-text-primary">
                  {reviews.averageRating.toFixed(1)}
                </span>
              </div>
            )}
          </div>

          {reviews.items.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviews.items.map((review) => (
                <article key={review.id} className="rounded-xl border border-gray-100 bg-white p-5 shadow-soft">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <RatingStars rating={review.rating} />
                    <time className="text-xs text-text-muted" dateTime={review.createdAt}>
                      {formatReviewDate(review.createdAt)}
                    </time>
                  </div>
                  {review.title && (
                    <h3 className="font-display text-base font-semibold text-text-primary mb-2">
                      {review.title}
                    </h3>
                  )}
                  {review.body && (
                    <p className="text-sm leading-6 text-text-secondary mb-4">{review.body}</p>
                  )}
                  <p className="text-xs font-medium text-text-muted">
                    Reviewed by {review.userFirstName || "Customer"}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function RatingStars({
  rating,
  sizeClassName = "w-4 h-4",
}: {
  rating: number;
  sizeClassName?: string;
}) {
  const filledStars = Math.max(0, Math.min(5, Math.round(rating)));

  return (
    <div className="flex items-center gap-0.5 text-warning" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <svg
          key={index}
          className={`${sizeClassName} ${index < filledStars ? "fill-current" : "fill-none text-text-muted"}`}
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            stroke="currentColor"
            strokeWidth="1.5"
            d="m10 2.5 2.14 4.34 4.79.7-3.47 3.38.82 4.77L10 13.44l-4.28 2.25.82-4.77-3.47-3.38 4.79-.7L10 2.5Z"
          />
        </svg>
      ))}
    </div>
  );
}

function formatReviewDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
