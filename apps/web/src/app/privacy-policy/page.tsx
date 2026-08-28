import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { Lock, ShieldCheck, Database, Clock, Scale } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Notice & Data Protection — Excel Rx",
  description:
    "How Excel Medicine Ltd and Excel Rx collect, process, and protect your personal medical data under UK GDPR and Data Protection Act 2018.",
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Privacy notice"
            as="h1"
            title="Privacy notice & data protection"
            intro="How we collect, use, and protect your personal and confidential health information."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Controller */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">1. Data Controller</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              <strong className="text-ink-primary">{companyData.legalName}</strong> (company number {companyData.registration.companyNumber}) is the data controller for information you provide to us. Our registered office is {companyData.registeredOffice}. We are registered with the Information Commissioner&rsquo;s Office under reference <strong className="font-mono text-accent-brand">{companyData.registration.ico}</strong>.
            </p>
          </div>

          {/* What we collect */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">2. What Information We Collect</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              We collect your name, date of birth, contact details, delivery address, and confidential health information including medical history, concurrent medications, allergies, and symptom assessments. We also record consultation answers, prescribing clinician notes, dispensary records, identity verification logs, and communication history.
            </p>
          </div>

          {/* Lawful basis */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">3. Lawful Basis for Health Information</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              Under UK GDPR, our lawful basis for processing standard personal data is Article 6(1)(b) (performance of a contract). For special category health information, our lawful basis is Article 9(2)(h) (provision of health care or treatment), read with paragraph 2 of Schedule 1 to the Data Protection Act 2018. Your records are handled strictly by registered healthcare professionals bound by legal duties of medical confidentiality.
            </p>
          </div>

          {/* Third parties */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">4. Data Sharing & Third Parties</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              We share essential data only with authorized partners required to fulfill our healthcare services: delivery couriers ({companyData.couriers}), verified identity verification providers, secure payment gateways (Stripe), NHS GP notification services (where you provide consent), and regulatory authorities when legally required.
            </p>
          </div>

          {/* Storage & Retention */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">5. Retention & Security</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              All clinical records are hosted on encrypted UK-based servers. Under UK medical record standards, prescription and consultation records are retained for 8 years following the last treatment date. Financial records are retained for 6 years in compliance with HMRC requirements.
            </p>
          </div>

          {/* Automated decisions */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">6. No Automated Clinical Decisions</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              Our digital questionnaire gathers patient symptoms and highlights clinical contraindications for our medical team. However, an algorithm never makes a prescribing decision. Every single consultation is reviewed by a GMC-registered UK doctor who holds full clinical accountability.
            </p>
          </div>

          {/* Rights */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">7. Your Data Rights</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              Under UK GDPR, you have the right to request access to your medical records (Subject Access Request), request rectification of inaccurate data, request restriction of processing, and lodge a complaint with the Information Commissioner&rsquo;s Office at{" "}
              <a href={externalLinks.ico} target="_blank" rel="noreferrer" className="text-accent-brand font-bold underline">
                ico.org.uk
              </a>.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
