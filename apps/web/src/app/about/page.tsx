import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { ArrowRight, ShieldCheck, UserCheck, CheckCircle2 } from "lucide-react";

export const metadata: Metadata = {
  title: "About Us — Clinical Team & Governance",
  description:
    "Learn about Excel Rx, our Superintendent Pharmacist Majd Aljeroudi, Prescriber Dr Zubair Gani Wani, and our registered Cardiff pharmacy premises.",
};

export default function AboutPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="About Excel Rx"
            as="h1"
            title="A modern online pharmacy built on clinical accountability"
            intro={
              <>
                <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
                  Excel Rx is an online pharmacy registered with the General Pharmaceutical Council under number {companyData.registration.gphc}. We are a trading name of Excel Medicine Ltd, a healthcare company registered in Wales with company number {companyData.registration.companyNumber}.
                </p>
                <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
                  We operate from registered pharmacy premises at {companyData.address}. Our independent prescribing service is registered with Healthcare Inspectorate Wales under reference {companyData.registration.hiw}.
                </p>
                <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg font-semibold text-ink-primary">
                  We are a dedicated, clinician-led team. You will always know who is responsible for your medical care and how to reach them directly.
                </p>
              </>
            }
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Superintendent Pharmacist */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
                  Superintendent Pharmacist
                </p>
                <h2 className="text-2xl font-extrabold text-ink-primary sm:text-3xl">
                  {companyData.superintendent.name}
                </h2>
              </div>
            </div>
            <p className="mt-3 text-sm font-bold text-ink-secondary">
              {companyData.superintendent.credentials}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {companyData.superintendent.role}
            </p>
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-accent-brand">
              {companyData.superintendent.registrationBody} Registration Number: {companyData.superintendent.registrationNumber}
            </p>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary">
              {companyData.superintendent.bio}
            </p>
            <a
              href={externalLinks.gphcRegister}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-accent-brand hover:underline"
            >
              Verify on the GPhC Official Register <ArrowRight className="size-4" />
            </a>
          </div>

          {/* Independent Prescriber */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                <UserCheck className="size-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
                  Clinical Prescriber
                </p>
                <h2 className="text-2xl font-extrabold text-ink-primary sm:text-3xl">
                  {companyData.prescriber.name}
                </h2>
              </div>
            </div>
            <p className="mt-3 text-sm font-bold text-ink-secondary">
              {companyData.prescriber.credentials}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {companyData.prescriber.role}
            </p>
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-accent-brand">
              {companyData.prescriber.registrationBody} Registration Number: {companyData.prescriber.registrationNumber}
            </p>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary">
              {companyData.prescriber.bio}
            </p>
            <a
              href={externalLinks.gmcRegister}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-accent-brand hover:underline"
            >
              Verify on the GMC Official Register <ArrowRight className="size-4" />
            </a>
          </div>

          {/* Governance & Standards */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">
              How our service is governed
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary">
              Our clinical operations follow strict Standard Operating Procedures (SOPs) and clinical risk assessments under continuous oversight by our Superintendent Pharmacist and medical team.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 p-4 bg-surface-brand rounded-2xl border border-slate-200">
                <CheckCircle2 className="size-5 text-accent-brand shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-ink-primary">Prescribing Decisions</h4>
                  <p className="text-xs text-ink-secondary mt-1">Excel Medicine Ltd is clinically responsible for medical assessments and prescription generation.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 bg-surface-brand rounded-2xl border border-slate-200">
                <CheckCircle2 className="size-5 text-accent-brand shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-ink-primary">Dispensary Operations</h4>
                  <p className="text-xs text-ink-secondary mt-1">Excel Rx registered pharmacy premises in Cardiff dispenses, checks, and packs all medications.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
