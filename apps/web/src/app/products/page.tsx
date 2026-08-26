import { getCatalogProducts, getCatalogCategories } from "@/lib/api";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { optimizeImageUrl } from "@/lib/image";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products",
  description:
    "Browse clinically-approved treatments and medications at ExcelRx, a GPhC-registered UK online pharmacy. Next-day delivery available.",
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
    getCatalogProducts({ page, limit: 12, category: params.category, q: params.q, sort: params.sort || "newest" }),
    getCatalogCategories(),
  ]);

  return (
    <div className="bg-surface-warm min-h-screen">
      <div className="container-page py-10 sm:py-14">
        <div className="mb-10">
          <h1 className="heading-lg mb-3">Our Products</h1>
          <p className="text-body-lg">Browse our range of clinically-approved treatments and medications.</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          <aside className="lg:w-64 shrink-0">
            <div className="bg-white rounded-2xl shadow-card p-5 lg:sticky lg:top-24">
              <h3 className="font-display text-sm font-semibold text-text-primary uppercase tracking-wider mb-3">
                Categories
              </h3>
              <ul className="space-y-1">
                <li>
                  <Link
                    href="/products"
                    className={`block px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                      !params.category
                        ? "bg-primary/10 text-primary"
                        : "text-text-secondary hover:bg-gray-50 hover:text-text-primary"
                    }`}
                  >
                    All Products
                  </Link>
                </li>
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      href={`/products?category=${cat.slug}`}
                      className={`block px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        params.category === cat.slug
                          ? "bg-primary/10 text-primary"
                          : "text-text-secondary hover:bg-gray-50 hover:text-text-primary"
                      }`}
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <main className="flex-1">
            {params.q && (
              <p className="text-body mb-6">
                Results for &ldquo;<span className="font-medium text-text-primary">{params.q}</span>&rdquo; &mdash; {productsData.total} found
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {productsData.items.map((product) => (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  className="card-product group"
                >
                  <div className="aspect-[4/3] bg-gradient-to-br from-primary/5 to-secondary/10 flex items-center justify-center relative overflow-hidden">
                    {product.image ? (
                      <Image
                        src={optimizeImageUrl(product.image) ?? product.image}
                        alt={product.name}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <svg className="w-16 h-16 text-primary/20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                      </svg>
                    )}
                    {product.isPrescriptionOnly && (
                      <div className="absolute top-3 right-3"><span className="badge-pom">POM</span></div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-medium text-text-primary group-hover:text-primary transition-colors mb-1">
                      {product.name}
                    </h3>
                    {product.minPrice && (
                      <p className="text-lg font-bold text-primary">
                        From &pound;{(() => { const val = parseFloat(product.minPrice); return isNaN(val) ? "0.00" : val.toFixed(2); })()}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>

            {productsData.items.length === 0 && (
              <div className="text-center py-16">
                <svg className="w-16 h-16 text-text-muted mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <p className="text-text-secondary text-lg">No products found.</p>
                <Link href="/products" className="btn-outline mt-4 inline-flex">View all products</Link>
              </div>
            )}

            {productsData.totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-10">
                {Array.from({ length: productsData.totalPages }, (_, i) => i + 1).map((p) => {
                  const sp = new URLSearchParams(params as any);
                  sp.set("page", String(p));
                  return (
                    <Link
                      key={p}
                      href={`/products?${sp.toString()}`}
                      className={`w-10 h-10 flex items-center justify-center rounded-xl text-sm font-medium transition-all ${
                        p === page
                          ? "bg-primary text-white"
                          : "bg-white text-text-secondary hover:text-text-primary border border-gray-200"
                      }`}
                    >
                      {p}
                    </Link>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
