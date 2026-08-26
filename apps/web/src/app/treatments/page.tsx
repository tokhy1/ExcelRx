import { getCatalogTreatments } from "@/lib/api";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Treatments",
  description:
    "Start a free, confidential online consultation with a UK-registered doctor at ExcelRx. GPhC-registered online pharmacy, discreet delivery.",
  alternates: { canonical: "/treatments" },
};

export default async function TreatmentsPage() {
  const treatments = await getCatalogTreatments();

  return (
    <div className="bg-surface-warm min-h-screen">
      <div className="container-page py-10 sm:py-14">
        <div className="max-w-2xl mb-10">
          <h1 className="heading-lg mb-3">Treatments</h1>
          <p className="text-body-lg">
            Select a condition to start your online consultation with a UK-registered doctor.
            All consultations are free, confidential, and usually reviewed within hours.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {treatments.map((treatment: any) => (
            <Link
              key={treatment.id}
              href={`/treatments/${treatment.slug}`}
              className="card-treatment group"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/5 flex items-center justify-center mb-4 group-hover:bg-primary/10 transition-colors">
                <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </div>
              <h3 className="font-display text-lg font-semibold text-text-primary mb-2 group-hover:text-primary transition-colors">
                {treatment.name}
              </h3>
              {treatment.description && (
                <p className="text-sm text-text-secondary line-clamp-2 mb-4">
                  {treatment.description}
                </p>
              )}
              <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                Start consultation
                <svg className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </span>
            </Link>
          ))}
        </div>

        {treatments.length === 0 && (
          <p className="text-text-secondary text-center py-16">No treatments available yet.</p>
        )}
      </div>
    </div>
  );
}
