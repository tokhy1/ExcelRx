import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { companyData } from "@excelrx/utils/client";
import { Truck, ShieldCheck, Clock, MapPin, AlertCircle } from "lucide-react";

export const metadata: Metadata = {
  title: "Delivery Information — Discreet UK Shipping",
  description:
    "Information on our Royal Mail and DPD tracked delivery services, plain discreet packaging, delivery timelines, and safe place policies.",
};

export default function DeliveryPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Shipping & Dispatch"
            as="h1"
            title="Delivery information"
            intro="All medications are dispensed directly from our registered Cardiff pharmacy and dispatched in tamper-evident, unmarked discreet packaging."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Packaging */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <ShieldCheck className="size-5" />
              </div>
              <h2 className="text-xl font-extrabold text-ink-primary">Discreet & Sealed Packaging</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Your medicine is dispensed by our registered pharmacists in Cardiff and dispatched via {companyData.couriers} in sturdy, plain packaging without any external branding, logos, or medication descriptions.
            </p>
          </div>

          {/* Timelines */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                <Clock className="size-5" />
              </div>
              <h2 className="text-xl font-extrabold text-ink-primary">Delivery Timelines & Tracking</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Orders approved by our prescriber before 3:00 PM Monday through Friday are dispatched the same day. Standard delivery takes 24 to 48 hours. Full tracking is provided upon dispatch. If your parcel has not arrived within {companyData.deliveryChase.toLowerCase()}, please telephone us on <strong className="text-ink-primary">{companyData.phone}</strong>.
            </p>
          </div>

          {/* Delivery Issues */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-brand/15 text-accent-brand">
                <AlertCircle className="size-5" />
              </div>
              <h2 className="text-xl font-extrabold text-ink-primary">Damaged or Tampered Parcels</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Do not consume any medication if the outer security seal or inner packaging appears damaged, opened, or tampered with. Contact our pharmacy team immediately so we can arrange an emergency replacement.
            </p>
          </div>

          {/* UK Only */}
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft/25 text-ink-primary">
                <MapPin className="size-5" />
              </div>
              <h2 className="text-xl font-extrabold text-ink-primary">UK Delivery Only</h2>
            </div>
            <p className="text-base leading-relaxed text-ink-secondary">
              Under UK pharmaceutical regulations, we deliver exclusively to valid residential addresses, workplaces, and verified collection points across Great Britain and Northern Ireland.
            </p>
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
