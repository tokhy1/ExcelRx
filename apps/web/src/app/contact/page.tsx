import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { Phone, Mail, MessageSquare, MapPin, AlertTriangle, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Contact Us — Clinical Team & Dispensary",
  description:
    "Get in touch with Excel Rx registered pharmacy team in Cardiff. Phone: 029 2264 5305, email: support@excelrx.co.uk.",
};

export default function ContactPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Contact us"
            as="h1"
            title="Get in touch with our clinical pharmacy team"
            intro="We are based at Cardiff Gate Business Park. If you have questions about your consultation or medication, our pharmacists and patient support team are here to help."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2">
            {/* Phone */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                  <Phone className="size-5" />
                </div>
                <h2 className="text-xl font-extrabold text-ink-primary">Telephone</h2>
              </div>
              <a href={`tel:${companyData.phone.replace(/\s/g, "")}`} className="text-2xl font-extrabold text-accent-brand hover:underline block">
                {companyData.phone}
              </a>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                {companyData.hours}. Ask for the pharmacy team if you have clinical questions about a medication.
              </p>
            </div>

            {/* Email */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                  <Mail className="size-5" />
                </div>
                <h2 className="text-xl font-extrabold text-ink-primary">Email Support</h2>
              </div>
              <a
                href={`mailto:${companyData.email}`}
                className="text-xl font-bold text-accent-brand hover:underline block"
              >
                {companyData.email}
              </a>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                We reply to all patient emails within {companyData.responseTime.toLowerCase()}.
              </p>
            </div>

            {/* Portal Message */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                  <MessageSquare className="size-5" />
                </div>
                <h2 className="text-xl font-extrabold text-ink-primary">Patient Portal</h2>
              </div>
              <p className="text-sm leading-relaxed text-ink-secondary">
                If you have an account, message our prescribing clinicians directly through your account dashboard. We reply within {companyData.responseTime.toLowerCase()}.
              </p>
            </div>

            {/* Postal Address */}
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                  <MapPin className="size-5" />
                </div>
                <h2 className="text-xl font-extrabold text-ink-primary">Registered Address</h2>
              </div>
              <p className="text-sm leading-relaxed text-ink-secondary">
                <strong className="text-ink-primary block">{companyData.tradingName}</strong>
                {companyData.address}
              </p>
            </div>
          </div>

          {/* Out of hours */}
          <div className="mt-8 rounded-3xl border-2 border-accent-brand bg-surface-light p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <AlertTriangle className="size-6 text-accent-brand" />
              <h2 className="text-xl font-extrabold text-ink-primary">Outside Our Operating Hours</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Excel Rx is not an emergency medical service. For urgent healthcare advice, call <strong className="text-ink-primary">NHS 111</strong> or contact your GP surgery. If someone is severely ill, experiencing chest pain, or injured, immediately call <strong className="text-ink-primary">999</strong>.
            </p>
            <p className="mt-3 text-sm text-ink-secondary">
              To locate an open local pharmacy when we are closed, visit{" "}
              <a href={externalLinks.nhs111Wales} target="_blank" rel="noreferrer" className="font-bold text-accent-brand hover:underline">
                111.wales.nhs.uk
              </a>{" "}
              or{" "}
              <a href={externalLinks.nhs} target="_blank" rel="noreferrer" className="font-bold text-accent-brand hover:underline">
                nhs.uk
              </a>.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
