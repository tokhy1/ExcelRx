import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { Cookie, ShieldAlert, CheckCircle2, Lock } from "lucide-react";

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
          {/* What are cookies */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">1. What Are Cookies?</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              Cookies are compact text files stored securely on your browser to keep your session authenticated, ensure security across medical consultations, and record preferences.
            </p>
          </div>

          {/* Essential cookies */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">2. Strictly Necessary Cookies</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              These cookies are fundamental for patient security, CSRF protection, session management, and shopping cart persistence. Because our pharmacy platform cannot operate securely without them, they are enabled by default.
            </p>
          </div>

          {/* What we never use */}
          <div className="rounded-3xl border-2 border-accent-brand bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-2">
              <ShieldAlert className="size-6 text-accent-brand" />
              <h2 className="text-xl font-extrabold text-ink-primary">3. What We Strictly Never Deploy</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              We never deploy third-party advertising pixels (such as Meta or TikTok pixels), session recording software (e.g. FullStory or Hotjar), or biometric trackers on any clinical consultation page or treatment questionnaire. Your health inquiries are never monetized or shared with ad networks.
            </p>
          </div>

          {/* Optional analytics */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <h2 className="text-xl font-extrabold text-ink-primary">4. Optional Analytics Cookies</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-secondary">
              With your explicit consent, we measure aggregate website performance and page speed. All data collected via optional analytics is anonymized and aggregated. You can toggle or revoke this consent at any time via the Cookie Preferences control.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
