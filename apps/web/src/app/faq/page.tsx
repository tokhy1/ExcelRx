import { sanitizeHtml } from "@/lib/sanitize-html";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  alternates: { canonical: "/faq" },
};

const FAQS = [
  {
    q: "Is ExcelRx a registered pharmacy?",
    a: "Yes. ExcelRx is a GPhC-registered online pharmacy. Our pharmacists and doctors are UK-licensed.",
  },
  {
    q: "How does the online consultation work?",
    a: "Complete a free medical questionnaire reviewed by one of our UK-registered doctors. If approved, your treatment is dispatched discreetly.",
  },
  {
    q: "How quickly will my order arrive?",
    a: "Approved orders are typically dispatched the same day and delivered within 1-3 working days.",
  },
  {
    q: "Is my data kept private?",
    a: "Absolutely. We are fully GDPR-compliant and your medical data is handled by our clinical team only.",
  },
];

export default function FaqPage() {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="bg-surface-warm min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <h1 className="font-display text-display-md font-bold text-text-primary mb-6">
          Frequently Asked Questions
        </h1>
        <div className="space-y-3">
          {FAQS.map((f, i) => (
            <details
              key={i}
              className="group bg-white rounded-xl border border-gray-100 overflow-hidden"
            >
              <summary className="flex items-center justify-between p-5 cursor-pointer list-none font-medium text-text-primary">
                {f.q}
                <svg
                  className="w-5 h-5 text-text-muted flex-shrink-0 transition-transform group-open:rotate-180"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </summary>
              <div className="px-5 pb-5">
                <p className="text-sm text-text-secondary leading-relaxed">{f.a}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
