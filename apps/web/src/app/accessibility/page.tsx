import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData } from "@excelrx/utils/client";
import { CheckCircle2, Phone, AlertTriangle } from "lucide-react";

export const metadata: Metadata = {
  title: "Accessibility Statement — WCAG 2.1 AA Compliance",
  description:
    "Accessibility commitment and technical standards implemented on Excel Rx in accordance with WCAG 2.1 Level AA guidelines.",
};

export default function AccessibilityPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Accessibility"
            as="h1"
            title="Accessibility statement"
            intro="We are dedicated to ensuring that digital healthcare is accessible and intuitive for all patients, regardless of ability or assistive technology."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Commitment */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">1. Our Accessibility Standard</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              Excel Rx is designed and developed to comply with Level AA of the Web Content Accessibility Guidelines (WCAG 2.1).
            </p>
          </div>

          {/* Implemented features */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">2. Accessibility Implementations</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-secondary">
              {[
                "Semantic HTML5 landmarks and accessible ARIA attributes across all components",
                "Full keyboard navigability for dialogs, menus, forms, and consultation cards",
                "High color contrast ratios exceeding WCAG AA minimums (4.5:1 for body text)",
                "Clear, visible focus rings and skip-to-content navigation links",
                "Support for operating system preferences including prefers-reduced-motion",
                "Responsive design scaling up to 200% zoom without loss of functionality",
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle2 className="size-5 text-accent-brand shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Alternative Formats */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">3. Requesting Assistance or Alternative Formats</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              If you require consultation materials, patient information leaflets, or correspondence in an alternative format (e.g. large print, audio, or telephone assistance), please call our team on <strong className="text-ink-primary">{companyData.phone}</strong> or email <a href={`mailto:${companyData.email}`} className="text-accent-brand font-bold underline">{companyData.email}</a>.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
