import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { ShieldAlert, ShieldCheck, Lock, Sliders } from "lucide-react";
import { CookiePreferencesPanel } from "@/components/cookie-preferences-panel";

export const metadata: Metadata = {
  title: "Cookie Policy — Transparent Privacy & Tracking",
  description:
    "How Excel Rx uses essential cookies and respects your privacy. We never use advertising pixels, session replay, or heatmapping on clinical consultation pages.",
};

export default function CookiePolicyPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Cookie policy"
            as="h1"
            title="Cookie policy"
            intro="How we use cookies and strictly protect your health privacy on our digital pharmacy platform."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Interactive Cookie Preferences Panel */}
          <CookiePreferencesPanel />

          {/* What are cookies */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">1. What Are Cookies?</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              Cookies are small, secure text files stored on your browser to keep your session authenticated, ensure security across clinical consultations, and record your privacy preferences.
            </p>
          </div>

          {/* Essential cookies */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-6 text-emerald-600" />
              <h2 className="text-xl font-extrabold text-ink-primary">2. Strictly Necessary Cookies</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              These cookies are essential for our pharmacy website to operate securely. Because the platform cannot function safely without them, they do not require optional consent:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm text-ink-secondary">
              <li>
                <strong className="text-ink-primary font-mono">refresh_token</strong>: Secure, HttpOnly cookie used to maintain authenticated patient and prescriber sessions without exposing credentials to client-side scripts.
              </li>
              <li>
                <strong className="text-ink-primary font-mono">csrf_token</strong>: Cryptographic token protecting every form submission against Cross-Site Request Forgery attacks.
              </li>
              <li>
                <strong className="text-ink-primary font-mono">excelrx_consent</strong>: Remembers your privacy choices so you are not repeatedly prompted on subsequent visits.
              </li>
              <li>
                <strong className="text-ink-primary">Sentry Error Monitoring</strong>: Diagnostic logging for technical crashes and broken checkout flows. All network payloads are strictly PII-scrubbed before transmission, and clinical questionnaire responses are never logged.
              </li>
            </ul>
          </div>

          {/* What we never use */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <ShieldAlert className="size-6 text-accent-brand" />
              <h2 className="text-xl font-extrabold text-ink-primary">3. What We Strictly Never Deploy</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              We never deploy third-party advertising pixels (such as Meta, Google Ads, or TikTok pixels), session recording software (e.g. FullStory, Hotjar, or Smartlook), or cross-site tracking scripts on any clinical consultation page or treatment questionnaire. Your health data and prescription requests are never monetized, profiled, or shared with advertising networks.
            </p>
          </div>

          {/* Optional analytics */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">4. Optional Analytics & Telemetry</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              With your explicit consent, we measure aggregate page load times and navigation flows to identify and fix performance bottlenecks. All analytics data is completely anonymized. You can change or revoke your consent at any time using the preferences control above or via the Cookie Preferences link in the footer.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
