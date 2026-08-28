import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { ArrowRight, ShieldCheck, Building2, UserCheck, FileCheck, Lock } from "lucide-react";

export const metadata: Metadata = {
  title: "Regulatory Information — GPhC & HIW Verification",
  description:
    "Statutory and regulatory credentials for Excel Rx: GPhC registered pharmacy premises #9013248, HIW reference #HIW/01433RM, ICO reference #C1933472.",
};

export default function RegulatoryInformationPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Compliance & Governance"
            as="h1"
            title="Regulatory information"
            intro="Complete transparency regarding our professional registrations, governing bodies, and direct links to verify our licenses independently."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Registered Pharmacy */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <Building2 className="size-5" />
              </div>
              <h2 className="text-2xl font-extrabold text-ink-primary">The Registered Pharmacy</h2>
            </div>
            <div className="space-y-2 text-base leading-relaxed text-ink-secondary">
              <p><strong className="text-ink-primary">Trading Name:</strong> {companyData.tradingName}</p>
              <p><strong className="text-ink-primary">Registered Address:</strong> {companyData.address}</p>
              <p><strong className="text-ink-primary">Telephone:</strong> {companyData.phone} ({companyData.hours})</p>
              <p><strong className="text-ink-primary">Email:</strong> {companyData.email}</p>
              <p><strong className="text-ink-primary">GPhC Registered Premises Number:</strong> <span className="font-mono font-bold text-accent-brand">{companyData.registration.gphc}</span></p>
            </div>
          </div>

          {/* Legal Ownership */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                <FileCheck className="size-5" />
              </div>
              <h2 className="text-2xl font-extrabold text-ink-primary">Corporate Ownership & Registration</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Excel Rx is a trading name of <strong className="text-ink-primary">{companyData.legalName}</strong>, registered in Wales with Companies House under company number <strong className="text-ink-primary">{companyData.registration.companyNumber}</strong>.
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              Registered Office: {companyData.registeredOffice}
            </p>
          </div>

          {/* Superintendent Pharmacist */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <ShieldCheck className="size-5" />
              </div>
              <h2 className="text-2xl font-extrabold text-ink-primary">Superintendent Pharmacist</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              <strong className="text-ink-primary">{companyData.superintendent.name}</strong>, {companyData.superintendent.credentials}, GPhC registration number <strong className="font-mono text-accent-brand">{companyData.superintendent.registrationNumber}</strong>.
            </p>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              The Superintendent Pharmacist is legally and professionally accountable for the standard of practice, dispensing operations, and patient safety across our pharmacy.
            </p>
          </div>

          {/* Prescribing Service */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                <UserCheck className="size-5" />
              </div>
              <h2 className="text-2xl font-extrabold text-ink-primary">Prescribing Service & HIW Registration</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Prescribing is provided by {companyData.legalName} from {companyData.address}. Our independent prescribing service is registered with <strong className="text-ink-primary">Healthcare Inspectorate Wales (HIW)</strong> under reference <strong className="font-mono text-accent-brand">{companyData.registration.hiw}</strong>.
            </p>
            <p className="mt-2 text-base leading-relaxed text-ink-secondary">
              Our clinical prescriber is <strong className="text-ink-primary">{companyData.prescriber.name}</strong>, GMC registration number <strong className="font-mono text-accent-brand">{companyData.prescriber.registrationNumber}</strong>.
            </p>
          </div>

          {/* Official Verification Links */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-2xl font-extrabold text-ink-primary mb-6">Independent Verification Links</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <a
                href={externalLinks.gphcRegister}
                target="_blank"
                rel="noreferrer"
                className="p-5 rounded-2xl bg-surface-brand border border-slate-200 hover:border-accent-brand hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <h4 className="text-base font-bold text-ink-primary">General Pharmaceutical Council (GPhC)</h4>
                  <p className="text-xs text-ink-secondary mt-1">Verify pharmacy premises #{companyData.registration.gphc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand">
                  Verify Premises <ArrowRight className="size-3" />
                </span>
              </a>

              <a
                href={externalLinks.gmcRegister}
                target="_blank"
                rel="noreferrer"
                className="p-5 rounded-2xl bg-surface-brand border border-slate-200 hover:border-accent-brand hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <h4 className="text-base font-bold text-ink-primary">General Medical Council (GMC)</h4>
                  <p className="text-xs text-ink-secondary mt-1">Verify doctor #{companyData.prescriber.registrationNumber}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand">
                  Verify Doctor <ArrowRight className="size-3" />
                </span>
              </a>

              <a
                href={externalLinks.hiw}
                target="_blank"
                rel="noreferrer"
                className="p-5 rounded-2xl bg-surface-brand border border-slate-200 hover:border-accent-brand hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <h4 className="text-base font-bold text-ink-primary">Healthcare Inspectorate Wales (HIW)</h4>
                  <p className="text-xs text-ink-secondary mt-1">Verify service reference #{companyData.registration.hiw}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand">
                  Verify Service <ArrowRight className="size-3" />
                </span>
              </a>

              <a
                href={externalLinks.ico}
                target="_blank"
                rel="noreferrer"
                className="p-5 rounded-2xl bg-surface-brand border border-slate-200 hover:border-accent-brand hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <h4 className="text-base font-bold text-ink-primary">Information Commissioner&rsquo;s Office (ICO)</h4>
                  <p className="text-xs text-ink-secondary mt-1">Verify data protection #{companyData.registration.ico}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-accent-brand">
                  Verify ICO <ArrowRight className="size-3" />
                </span>
              </a>
            </div>
          </div>

          {/* Data Protection */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <Lock className="size-5" />
              </div>
              <h2 className="text-2xl font-extrabold text-ink-primary">Data Protection & Privacy</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Excel Medicine Ltd is registered as a data controller with the Information Commissioner&rsquo;s Office under reference <strong className="font-mono text-accent-brand">{companyData.registration.ico}</strong>. All medical records and consultations are protected under strict UK GDPR and NHS confidentiality frameworks.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
