import { getCatalogTreatments } from "@/lib/api";
import Link from "next/link";
import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { ArrowRight, Stethoscope } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Conditions We Treat — Doctor-Led Online Consultations",
  description:
    "Explore our range of clinical conditions and start a confidential online medical consultation reviewed by a UK registered doctor. Discreet prescription delivery.",
  alternates: { canonical: "/treatments" },
};

export default async function TreatmentsPage() {
  const treatments = await getCatalogTreatments().catch(() => []);

  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Conditions we treat"
            as="h1"
            title="Doctor-led clinical treatments"
            intro="Each medical service begins with a confidential online consultation. A GMC-registered UK doctor reviews every assessment before any prescription is issued."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {treatments.length > 0 ? (
              treatments.map((treatment) => (
                <Link
                  key={treatment.id}
                  href={`/treatments/${treatment.slug}`}
                  className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-surface-light p-8 transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand hover:shadow-xl flex flex-col justify-between"
                >
                  <div>
                    <div className="h-1.5 w-12 rounded-full bg-gradient-to-r from-accent-brand to-accent-soft" />
                    <h2 className="mt-6 text-2xl font-extrabold text-ink-primary group-hover:text-accent-brand transition-colors">
                      {treatment.name}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-ink-secondary line-clamp-3">
                      {treatment.description || "Start a confidential online medical consultation to determine appropriate prescription treatments."}
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-ink-muted">Online consultation</span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-accent-brand group-hover:translate-x-1 transition-transform">
                      Learn more <ArrowRight className="size-4" />
                    </span>
                  </div>
                </Link>
              ))
            ) : (
              // Fallback cards if no API items loaded
              [
                { title: "Men's Health", desc: "Clinically approved treatments for erectile dysfunction, premature ejaculation, and hair loss.", slug: "mens-health" },
                { title: "Weight Management", desc: "Doctor-supervised weight loss injections and support plans.", slug: "weight-management" },
                { title: "Women's Health", desc: "Contraception, period delay, and hormonal healthcare consultations.", slug: "womens-health" },
              ].map((c) => (
                <Link
                  key={c.slug}
                  href={`/treatments`}
                  className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-surface-light p-8 transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand hover:shadow-xl flex flex-col justify-between"
                >
                  <div>
                    <div className="h-1.5 w-12 rounded-full bg-gradient-to-r from-accent-brand to-accent-soft" />
                    <h2 className="mt-6 text-2xl font-extrabold text-ink-primary group-hover:text-accent-brand transition-colors">
                      {c.title}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{c.desc}</p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-ink-muted">Online consultation</span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-accent-brand group-hover:translate-x-1 transition-transform">
                      Learn more <ArrowRight className="size-4" />
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
