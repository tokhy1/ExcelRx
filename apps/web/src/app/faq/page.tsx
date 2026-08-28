import type { Metadata } from "next";
import { SectionHeading, Accordion, SafetyStrip } from "@excelrx/ui";
import { faqData } from "@excelrx/utils/client";

export const metadata: Metadata = {
  title: "Frequently Asked Questions — Excel Rx",
  description:
    "Find answers to frequently asked questions regarding our online consultations, GMC doctor reviews, prescription delivery, and patient safety.",
};

export default function FaqPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Frequently asked questions"
            as="h1"
            title="Frequently asked questions"
            intro="Answers to the questions we are asked most often about our clinical assessment, registered pharmacy, dispensing, and delivery."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="space-y-12">
            {faqData.map((section) => (
              <div key={section.section}>
                <h2 className="mb-6 text-2xl font-extrabold text-ink-primary">{section.section}</h2>
                <Accordion items={section.items} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
