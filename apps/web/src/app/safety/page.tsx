import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { AlertTriangle, ShieldAlert, FileText, Trash2, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Patient & Medicine Safety — Excel Rx",
  description:
    "Crucial patient safety guidance: reporting adverse effects via MHRA Yellow Card, managing side effects, emergency numbers, and safe disposal of medicines.",
};

export default function SafetyPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Clinical Safety"
            as="h1"
            title="Medicine and patient safety"
            intro="Your safety is our primary clinical obligation. Learn how to manage side effects, when to seek urgent medical attention, and how to safely dispose of unused medicines."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Emergency Alert */}
          <div className="rounded-3xl border-2 border-red-500 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="size-6 text-red-600" />
              <h2 className="text-xl font-extrabold text-ink-primary">Emergency Symptoms (Call 999)</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              If you experience signs of severe allergic reaction (anaphylaxis) &mdash; such as sudden swelling of the lips, tongue, face, or throat, severe shortness of breath, tightness in your chest, or dizziness &mdash; <strong className="text-red-700 font-bold">call 999 immediately</strong> or go to your nearest A&E hospital department.
            </p>
          </div>

          {/* Side effects & MHRA Yellow Card */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <ShieldAlert className="size-5" />
              </div>
              <h2 className="text-xl font-extrabold text-ink-primary">Reporting Adverse Effects (MHRA Yellow Card)</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              You can report suspected side effects from any medication directly to the UK Medicines and Healthcare products Regulatory Agency (MHRA) through the Yellow Card Scheme at{" "}
              <a
                href={externalLinks.yellowCard}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-accent-brand hover:underline inline-flex items-center gap-1"
              >
                yellowcard.mhra.gov.uk <ArrowRight className="size-3" />
              </a>
              . Reporting helps make medicines safer for everyone across the UK.
            </p>
            <p className="mt-3 text-sm text-ink-secondary">
              Please also contact our pharmacy team on <strong className="text-ink-primary">{companyData.phone}</strong> so our Superintendent Pharmacist can update your clinical records.
            </p>
          </div>

          {/* Black Triangle Monitoring */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                <FileText className="size-5" />
              </div>
              <h2 className="text-xl font-extrabold text-ink-primary">The Black Triangle Symbol (▼)</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Some newly licensed medications carry an inverted black triangle (▼) on their packaging or patient information leaflet. This indicates intensive clinical monitoring by the MHRA. It does not mean the medicine is unsafe; rather, prescribers and patients are encouraged to report any unexpected symptoms.
            </p>
          </div>

          {/* Safe Disposal */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <Trash2 className="size-5" />
              </div>
              <h2 className="text-xl font-extrabold text-ink-primary">Safe Disposal of Unused Medicines</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Never dispose of medicines via household rubbish or wastewater drains, as this damages the environment and water systems. You can return unused or expired medicines to any local community pharmacy for safe, compliant destruction free of charge.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
