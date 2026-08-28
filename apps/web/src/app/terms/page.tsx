import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData } from "@excelrx/utils/client";
import { FileText, AlertCircle, Scale, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms & Conditions of Supply — Excel Rx",
  description:
    "Terms and conditions of supply for medical consultations, clinical assessments, and prescription medications provided by Excel Medicine Ltd and Excel Rx.",
};

export default function TermsPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Terms and conditions"
            as="h1"
            title="Terms & conditions of supply"
            intro="Please read these terms carefully before submitting an online consultation or purchasing products from Excel Rx."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Parties */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">1. Contracting Parties</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              The clinical assessment contract is entered into with <strong className="text-ink-primary">{companyData.legalName}</strong> (company number {companyData.registration.companyNumber}). Dispensing and medication supply are executed by Excel Rx, our GPhC registered pharmacy in Cardiff (premises number {companyData.registration.gphc}).
            </p>
          </div>

          {/* Accurate Information */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <AlertCircle className="size-6 text-accent-brand" />
              <h2 className="text-xl font-extrabold text-ink-primary">2. Patient Duty to Provide Accurate Information</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Our prescribers rely wholly on the honesty and accuracy of your questionnaire responses. Providing false, misleading, or incomplete information regarding your health, allergies, or concurrent medications poses grave clinical risks. If inaccurate information is identified, we reserve the right to immediately decline treatment and close your patient account.
            </p>
          </div>

          {/* Clinical Discretion */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <Scale className="size-6 text-accent-brand" />
              <h2 className="text-xl font-extrabold text-ink-primary">3. Clinical Discretion to Decline Prescription</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Submitting an online consultation or payment does not guarantee the issuance of a prescription. Our doctor exercises complete independent clinical discretion. If a medicine is deemed unsuitable or unsafe for your profile, we will refuse the prescription, explain our clinical reasoning, and direct you to appropriate alternative NHS services.
            </p>
          </div>

          {/* Age & Identity */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">4. Age Restrictions & Identity Checks</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              Services are restricted to individuals aged 18 and over residing in the United Kingdom. We conduct electronic identity verification prior to any supply. You may not request consultations or prescriptions on behalf of third parties.
            </p>
          </div>

          {/* Pricing & Refunds */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">5. Pricing & Cancellation Rights</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              All prices are transparently displayed in GBP before final confirmation. Due to UK pharmaceutical safety regulations, returned medicinal products cannot be resold or refunded once dispatched from our pharmacy dispensary.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
