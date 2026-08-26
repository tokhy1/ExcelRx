import { getCatalogTreatment } from "@/lib/api";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VariantSelector } from "./variant-selector";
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
    const treatment = await getCatalogTreatment(slug);
    if (!treatment) return {};
    return {
      title: treatment.name,
      description:
        treatment.description ??
        `Start a free online consultation for ${treatment.name} at ExcelRx, a GPhC-registered UK online pharmacy.`,
      alternates: { canonical: `/treatments/${slug}` },
    };
  } catch {
    return {};
  }
}

export default async function TreatmentDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let treatment;
  try {
    treatment = await getCatalogTreatment(slug);
  } catch {
    notFound();
  }

  const productSlugs = treatment.products?.map((tp: any) => tp.product?.slug).filter(Boolean) || [];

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
        name: treatment.name,
        item: `${SITE_URL}/treatments/${slug}`,
      },
    ],
  };

  return (
    <div className="bg-surface-warm min-h-screen">
      <JsonLd data={breadcrumbLd} />
      <div className="container-page py-8 sm:py-12">
        <nav className="flex items-center gap-2 text-sm text-text-secondary mb-8">
          <Link href="/treatments" className="hover:text-primary transition-colors">Treatments</Link>
          <svg className="w-4 h-4 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          <span className="text-text-primary font-medium">{treatment.name}</span>
        </nav>

        <div className="max-w-3xl">
          <h1 className="font-display text-display-md font-bold text-text-primary mb-4">
            {treatment.name}
          </h1>

          {treatment.description && (
            <p className="text-body-lg mb-8">{treatment.description}</p>
          )}

          <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8 mb-8">
            <h2 className="font-display text-lg font-semibold text-text-primary mb-5">How it works</h2>
            <div className="space-y-5">
              {[
                { step: "1", title: "Complete a consultation", desc: "Answer a few health questions about your condition. It only takes a few minutes." },
                { step: "2", title: "Doctor reviews your answers", desc: "A UK-registered doctor reviews your consultation — usually within hours." },
                { step: "3", title: "Treatment dispatched discreetly", desc: "If approved, your prescription is dispensed by our pharmacy and delivered in plain packaging." },
              ].map((item) => (
                <div key={item.step} className="flex gap-4">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-primary">{item.step}</span>
                  </div>
                  <div>
                    <p className="font-medium text-text-primary mb-0.5">{item.title}</p>
                    <p className="text-sm text-text-secondary">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <VariantSelector productSlugs={productSlugs} slug={slug} />

          {treatment.products && treatment.products.length > 0 && (
            <div className="mt-12">
              <h2 className="font-display text-lg font-semibold text-text-primary mb-5">
                Available products
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {treatment.products.map(({ product }: any) => (
                  <Link
                    key={product.id}
                    href={`/products/${product.slug}`}
                    className="flex items-center gap-4 p-4 bg-white rounded-xl border border-gray-100 hover:shadow-soft hover:border-primary/20 transition-all group"
                  >
                    <div className="w-14 h-14 rounded-xl bg-primary/5 flex items-center justify-center flex-shrink-0">
                      <svg className="w-7 h-7 text-primary/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-text-primary group-hover:text-primary transition-colors">{product.name}</p>
                      {product.isPrescriptionOnly && <span className="text-xs text-secondary-dark">Prescription only</span>}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
