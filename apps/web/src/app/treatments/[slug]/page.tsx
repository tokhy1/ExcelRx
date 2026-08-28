import { getCatalogTreatment } from "@/lib/api";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VariantSelector } from "./variant-selector";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import {
  SectionHeading,
  SafetyStrip,
  Badge,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@excelrx/ui";
import { ArrowRight, ShieldCheck, UserCheck, Stethoscope, AlertTriangle } from "lucide-react";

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
      title: `${treatment.name} — Online Medical Consultation & Prescriptions`,
      description:
        treatment.description ??
        `Start a confidential online consultation for ${treatment.name} at Excel Rx, a GPhC-registered UK online pharmacy.`,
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

  const productSlugs = treatment.products?.map((tp: { product?: { slug?: string } }) => tp.product?.slug).filter(Boolean) as string[] || [];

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
    <>
      <JsonLd data={breadcrumbLd} />

      <section className="bg-surface-brand pt-36 pb-12 sm:pt-40 sm:pb-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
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
                <BreadcrumbPage>{treatment.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <SectionHeading
            eyebrow="Clinical Treatment Service"
            as="h1"
            title={treatment.name}
            intro={treatment.description || "Start a confidential online medical consultation. Every assessment is reviewed by a GMC-registered UK doctor."}
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Variant Selector Component */}
          <VariantSelector productSlugs={productSlugs} slug={slug} />

          {/* 3-Step Process Breakdown */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-2xl font-extrabold text-ink-primary mb-8">How your consultation works</h2>
            <div className="grid gap-6 sm:grid-cols-3">
              <div className="space-y-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                  <UserCheck className="size-5" />
                </div>
                <h3 className="text-base font-bold text-ink-primary">1. Online Questionnaire</h3>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Answer questions about your symptoms, medical history, and existing medications.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                  <Stethoscope className="size-5" />
                </div>
                <h3 className="text-base font-bold text-ink-primary">2. Doctor Evaluation</h3>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Dr Zubair Gani Wani (GMC #7042110) or our medical team reviews your file to evaluate safety.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                  <ShieldCheck className="size-5" />
                </div>
                <h3 className="text-base font-bold text-ink-primary">3. Pharmacy Dispensing</h3>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Our Cardiff registered pharmacy dispenses and sends your prescription in plain packaging.
                </p>
              </div>
            </div>
          </div>

          {/* Red Flags / Contraindication Notice */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="size-6 text-accent-brand" />
              <h2 className="text-xl font-extrabold text-ink-primary">When not to use this online service</h2>
            </div>
            <p className="text-sm leading-relaxed text-ink-secondary mb-4">
              If you have sudden severe symptoms, severe chest pain, shortness of breath, or emergency complications, you must seek urgent in-person medical care:
            </p>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li className="flex items-start gap-2">
                <span className="size-1.5 rounded-full bg-accent-brand mt-2 shrink-0" />
                <span>Call <strong className="text-ink-primary">999</strong> immediately for emergency medical crises.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="size-1.5 rounded-full bg-accent-brand mt-2 shrink-0" />
                <span>Call <strong className="text-ink-primary">NHS 111</strong> or contact your local GP practice for urgent non-emergency medical advice.</span>
              </li>
            </ul>
          </div>

          {/* Available Medicines List */}
          {treatment.products && treatment.products.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
              <h2 className="text-2xl font-extrabold text-ink-primary mb-6">Available medications in this category</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {treatment.products.map(({ product }: { product: { id: string; name: string; slug: string; isPrescriptionOnly?: boolean; description?: string | null } }) => (
                  <Link
                    key={product.id}
                    href={`/products/${product.slug}`}
                    className="p-5 rounded-2xl bg-surface-brand border border-slate-200 hover:border-accent-brand hover:shadow-md transition-all flex items-center justify-between group"
                  >
                    <div>
                      <div className="mb-2">
                        <Badge variant={product.isPrescriptionOnly ? "pom" : "otc"}>
                          {product.isPrescriptionOnly ? "Prescription Only" : "Pharmacy Medicine"}
                        </Badge>
                      </div>
                      <h4 className="text-base font-extrabold text-ink-primary group-hover:text-accent-brand transition-colors">
                        {product.name}
                      </h4>
                      <p className="text-xs text-ink-secondary mt-1 line-clamp-1">
                        {product.description || "UK licensed treatment."}
                      </p>
                    </div>
                    <ArrowRight className="size-5 text-accent-brand group-hover:translate-x-1 transition-transform shrink-0 ml-4" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
