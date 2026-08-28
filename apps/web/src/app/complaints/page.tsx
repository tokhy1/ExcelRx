import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { Phone, Mail, MessageSquare, MapPin, AlertCircle, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Complaints & Concerns Procedure — Excel Rx",
  description:
    "How to raise a formal complaint or concern regarding your pharmacy care or prescribing service with Excel Rx.",
};

export default function ComplaintsPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Complaints and concerns"
            as="h1"
            title="Complaints and concerns procedure"
            intro="We take all feedback and complaints seriously and use them to continually improve our healthcare standards. Raising a concern will never adversely affect your medical care."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* How to Complain */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">1. How to reach our team</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              You can contact us via telephone on <strong className="text-ink-primary">{companyData.phone}</strong>, by email at <a href={`mailto:${companyData.email}`} className="text-accent-brand font-bold underline">{companyData.email}</a>, through your patient portal account, or by writing directly to:
            </p>
            <div className="mt-3 p-4 bg-surface-brand rounded-2xl text-sm font-semibold text-ink-primary border border-slate-200">
              {companyData.tradingName}<br />
              {companyData.address}
            </div>
          </div>

          {/* Details Needed */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">2. Information to include</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              To allow us to investigate promptly, please provide: your full legal name, date of birth, consultation or order reference number (if applicable), a description of what occurred, and what outcome you are seeking.
            </p>
          </div>

          {/* Investigation Timeline */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">3. Acknowledgement & Resolution Timeline</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              We formally acknowledge all complaints within <strong className="text-ink-primary">{companyData.complaintAcknowledgement.toLowerCase()}</strong>. Our Superintendent Pharmacist, {companyData.superintendent.name}, personally oversees clinical investigations and will provide a detailed written outcome within <strong className="text-ink-primary">{companyData.complaintResolution.toLowerCase()}</strong>. If additional time is required due to clinical complexities, you will be notified in writing.
            </p>
          </div>

          {/* Escalation Bodies */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <AlertCircle className="size-6 text-accent-brand" />
              <h2 className="text-xl font-extrabold text-ink-primary">4. External Regulatory Escalation</h2>
            </div>
            <p className="text-sm text-ink-secondary leading-relaxed mb-4">
              If you remain dissatisfied after our internal resolution, you have the right to escalate your complaint to statutory regulators:
            </p>
            <div className="space-y-3 text-sm text-ink-secondary">
              <p>
                &bull; <strong className="text-ink-primary">General Pharmaceutical Council (GPhC):</strong> Online at{" "}
                <a href={externalLinks.gphcHome} target="_blank" rel="noreferrer" className="text-accent-brand font-bold underline">
                  pharmacyregulation.org
                </a>{" "}
                or telephone 020 3713 8000.
              </p>
              <p>
                &bull; <strong className="text-ink-primary">Healthcare Inspectorate Wales (HIW):</strong> For independent prescribing concerns at{" "}
                <a href={externalLinks.hiw} target="_blank" rel="noreferrer" className="text-accent-brand font-bold underline">
                  hiw.org.uk
                </a>.
              </p>
              <p>
                &bull; <strong className="text-ink-primary">General Medical Council (GMC):</strong> Regarding a registered medical practitioner at{" "}
                <a href={externalLinks.gmcHome} target="_blank" rel="noreferrer" className="text-accent-brand font-bold underline">
                  gmc-uk.org
                </a>.
              </p>
              <p>
                &bull; <strong className="text-ink-primary">Information Commissioner&rsquo;s Office (ICO):</strong> Regarding data handling at{" "}
                <a href={externalLinks.ico} target="_blank" rel="noreferrer" className="text-accent-brand font-bold underline">
                  ico.org.uk
                </a>.
              </p>
            </div>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
