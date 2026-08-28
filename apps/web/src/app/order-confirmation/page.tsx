import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { CheckCircle2, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Order Confirmed — Excel Rx",
  description: "Thank you for your order. Your prescription or pharmacy items have been received.",
};

export default function OrderConfirmationPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-20 sm:pt-44 sm:pb-28 min-h-[75vh] flex items-center">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 w-full">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-12 text-center shadow-sm">
            <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-accent-brand/15 text-accent-brand mb-6">
              <CheckCircle2 className="size-10" />
            </div>
            <SectionHeading
              as="h1"
              title="Order confirmed"
              align="center"
              intro="Thank you for your order. We have received your request and will send you a confirmation email with tracking details shortly."
            />
            <div className="mt-8 flex flex-col gap-4 justify-center sm:flex-row">
              <Link
                href="/account/orders"
                className="rounded-full bg-primary-brand px-8 py-3.5 text-sm font-bold text-surface-brand transition-colors hover:bg-accent-brand hover:text-ink-primary"
              >
                View Your Orders
              </Link>
              <Link
                href="/"
                className="rounded-full border-2 border-slate-300 px-8 py-3.5 text-sm font-bold text-ink-primary transition-colors hover:border-accent-brand hover:text-accent-brand"
              >
                Return to Homepage
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
