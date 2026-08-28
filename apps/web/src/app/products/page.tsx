import { getCatalogProducts, getCatalogCategories } from "@/lib/api";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { optimizeImageUrl } from "@/lib/image";
import {
  SectionHeading,
  SafetyStrip,
  Badge,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
} from "@excelrx/ui";
import { ArrowRight, Search, Pill } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pharmacy Medicines & Treatments Catalog",
  description:
    "Browse authentic UK-sourced medications, prescription treatments, and over-the-counter healthcare products dispensed by Excel Rx registered pharmacy.",
  alternates: { canonical: "/products" },
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string; q?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const page = params.page ? parseInt(params.page, 10) : 1;
  const [productsData, categories] = await Promise.all([
    getCatalogProducts({
      page,
      limit: 12,
      category: params.category,
      q: params.q,
      sort: params.sort || "newest",
    }).catch(() => ({ items: [], total: 0, page: 1, limit: 12, totalPages: 1 })),
    getCatalogCategories().catch(() => []),
  ]);

  const totalPages = Math.max(1, Math.ceil(productsData.total / 12));

  return (
    <>
      <section className="bg-surface-brand pt-36 pb-12 sm:pt-40 sm:pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Pharmacy Catalog"
            as="h1"
            title="Pharmacy medicines & treatments"
            intro="Authentic UK-licensed medications dispensed directly from our registered Cardiff pharmacy under Superintendent Pharmacist supervision."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Sidebar Categories */}
            <aside className="lg:w-64 shrink-0">
              <div className="rounded-3xl border border-slate-200 bg-surface-light p-6 shadow-sm lg:sticky lg:top-28">
                <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-accent-brand mb-4">
                  Categories
                </h3>
                <ul className="space-y-1.5">
                  <li>
                    <Link
                      href="/products"
                      className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                        !params.category
                          ? "bg-accent-brand/10 text-accent-brand font-bold"
                          : "text-ink-secondary hover:bg-surface-brand hover:text-ink-primary"
                      }`}
                    >
                      All Medicines ({productsData.total})
                    </Link>
                  </li>
                  {categories.map((cat) => (
                    <li key={cat.id}>
                      <Link
                        href={`/products?category=${cat.slug}`}
                        className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                          params.category === cat.slug
                            ? "bg-accent-brand/10 text-accent-brand font-bold"
                            : "text-ink-secondary hover:bg-surface-brand hover:text-ink-primary"
                        }`}
                      >
                        {cat.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>

            {/* Product Grid Area */}
            <main className="flex-1 min-w-0">
              {params.q && (
                <p className="text-sm font-medium text-ink-secondary mb-6">
                  Showing search results for &ldquo;<span className="font-bold text-ink-primary">{params.q}</span>&rdquo; &mdash; {productsData.total} products found
                </p>
              )}

              {productsData.items.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {productsData.items.map((product) => {
                    const isPom = product.isPrescriptionOnly;
                    return (
                      <Link
                        key={product.id}
                        href={`/products/${product.slug}`}
                        className="group rounded-3xl border border-slate-200 bg-surface-light p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand hover:shadow-lg flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative aspect-4/3 w-full overflow-hidden rounded-2xl bg-surface-brand mb-6 flex items-center justify-center p-4">
                            {product.image ? (
                              <Image
                                src={optimizeImageUrl(product.image) ?? product.image}
                                alt={product.name}
                                fill
                                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                                className="object-contain p-4 transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="size-16 rounded-full bg-slate-100 flex items-center justify-center text-ink-muted">
                                <Pill className="size-8 text-accent-brand/50" />
                              </div>
                            )}
                            <div className="absolute top-3 left-3">
                              <Badge variant={isPom ? "pom" : "otc"}>
                                {isPom ? "Prescription Only" : "Pharmacy Medicine"}
                              </Badge>
                            </div>
                          </div>

                          <h2 className="text-xl font-extrabold text-ink-primary group-hover:text-accent-brand transition-colors">
                            {product.name}
                          </h2>
                          <p className="mt-2 text-sm text-ink-secondary line-clamp-2 leading-relaxed">
                            {product.description || "UK licensed medication dispensed from our Cardiff pharmacy."}
                          </p>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <span className="text-xs text-ink-muted block">From</span>
                            <span className="text-xl font-extrabold text-ink-primary">
                              £{product.minPrice ? Number(product.minPrice).toFixed(2) : "0.00"}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-accent-brand group-hover:translate-x-1 transition-transform">
                            View details <ArrowRight className="size-4" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-3xl border border-slate-200 bg-surface-light p-12 text-center">
                  <Pill className="size-10 text-ink-muted mx-auto mb-4 opacity-50" />
                  <h3 className="text-xl font-extrabold text-ink-primary mb-2">No medicines found</h3>
                  <p className="text-sm text-ink-secondary mb-6">
                    We could not find any medicines matching your current selection.
                  </p>
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
                  >
                    View All Products
                  </Link>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-12">
                  <Pagination>
                    <PaginationContent>
                      {page > 1 && (
                        <PaginationItem>
                          <PaginationPrevious
                            href={`/products?page=${page - 1}${params.category ? `&category=${params.category}` : ""}${params.q ? `&q=${params.q}` : ""}`}
                          />
                        </PaginationItem>
                      )}
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <PaginationItem key={p}>
                          <PaginationLink
                            href={`/products?page=${p}${params.category ? `&category=${params.category}` : ""}${params.q ? `&q=${params.q}` : ""}`}
                            isActive={p === page}
                          >
                            {p}
                          </PaginationLink>
                        </PaginationItem>
                      ))}
                      {page < totalPages && (
                        <PaginationItem>
                          <PaginationNext
                            href={`/products?page=${page + 1}${params.category ? `&category=${params.category}` : ""}${params.q ? `&q=${params.q}` : ""}`}
                          />
                        </PaginationItem>
                      )}
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </main>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
