"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SafetyStrip } from "@excelrx/ui";

/* ─── Step Data (all 7 original steps preserved verbatim) ─── */

interface Step {
  step: number;
  label: string;
  title: string;
  desc: string;
}

const STEPS: Step[] = [
  {
    step: 1,
    label: "Condition Selection",
    title: "You choose the condition you need help with",
    desc: "Each of our clinical services has its own consultation. Choose the category that matches your medical needs.",
  },
  {
    step: 2,
    label: "Eligibility Check",
    title: "We check a few things first",
    desc: "Before any clinical questions, we confirm you are 18 or over, live in the UK, and that the consultation is for yourself.",
  },
  {
    step: 3,
    label: "Identity Verification",
    title: "We verify who you are",
    desc: "We verify your identity before supplying any medication. This ensures patient safety and statutory compliance. It takes under two minutes.",
  },
  {
    step: 4,
    label: "Medical Consultation",
    title: "You complete the online questionnaire",
    desc: "You answer questions about your symptoms, medical history, concurrent conditions, and any prescription medications you take.",
  },
  {
    step: 5,
    label: "Doctor Review",
    title: "A GMC doctor reviews your answers",
    desc: "Your consultation is assessed by Dr Zubair Gani Wani (GMC #7042110) or our registered medical team to determine if treatment is clinically appropriate.",
  },
  {
    step: 6,
    label: "Pharmacy & Delivery",
    title: "Our pharmacy dispenses and sends it",
    desc: "If approved, our Cardiff pharmacy team dispenses your prescription under Superintendent Pharmacist supervision. It is dispatched in plain packaging via Royal Mail or DPD.",
  },
  {
    step: 7,
    label: "Ongoing Support",
    title: "We stay available throughout",
    desc: "You can message our healthcare team through your patient portal or phone us on 029 2264 5305. We reply to all patient queries within 48 hours.",
  },
];

/* ─── Scroll-triggered Reveal Hook ────────────────────────── */

function useScrollReveal(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, isVisible };
}

/* ─── Dynamic Timeline Progress Hook ──────────────────────── */

function useTimelineProgress(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setProgress(1);
      return;
    }

    const handleScroll = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const windowH = window.innerHeight;
      const start = rect.top + window.scrollY - windowH * 0.75;
      const end = rect.bottom + window.scrollY - windowH * 0.4;
      const current = window.scrollY;
      const p = Math.min(1, Math.max(0, (current - start) / (end - start)));
      setProgress(p);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [containerRef]);

  return progress;
}

/* ─── Main How It Works Component ─────────────────────────── */

export default function HowItWorksClient() {
  const timelineRef = useRef<HTMLDivElement>(null);
  const progress = useTimelineProgress(timelineRef);

  return (
    <div className="bg-surface-brand text-ink-primary min-h-screen">
      {/* ─── Hero Section ───────────────────────────────────── */}
      <section className="relative overflow-hidden pt-36 pb-16 sm:pt-44 sm:pb-24">
        {/* Ambient background glow */}
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-gradient-to-br from-accent-brand/8 via-accent-soft/5 to-transparent rounded-full blur-[100px] pointer-events-none -z-10" />

        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center relative">
          <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary sm:text-5xl lg:text-[3.5rem] leading-[1.12]">
            Healthcare, clear from{" "}
            <span className="text-accent-brand">start to finish</span>.
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-ink-secondary leading-relaxed">
            We want you to know exactly what happens before you start — what we ask you, who assesses your medical answers, and how your medicine is dispensed and delivered.
          </p>
        </div>
      </section>

      {/* ─── 7-Step Animated Timeline Journey ─────────────── */}
      <section className="relative pb-24 sm:pb-32" ref={timelineRef}>
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative">
            {/* Desktop Center Timeline Track */}
            <div
              className="hidden lg:block absolute left-1/2 top-4 bottom-4 -translate-x-1/2 w-0.5 pointer-events-none"
              aria-hidden="true"
            >
              <div className="absolute inset-0 bg-slate-200/80 rounded-full" />
              <div
                className="absolute top-0 left-0 right-0 bg-gradient-to-b from-accent-brand via-accent-soft to-primary-brand rounded-full transition-transform duration-100 ease-out origin-top shadow-[0_0_8px_rgba(40,194,194,0.4)]"
                style={{ transform: `scaleY(${progress})` }}
              />
            </div>

            {/* Mobile Left Timeline Track */}
            <div
              className="lg:hidden absolute left-5 sm:left-6 top-4 bottom-4 w-0.5 pointer-events-none"
              aria-hidden="true"
            >
              <div className="absolute inset-0 bg-slate-200/80 rounded-full" />
              <div
                className="absolute top-0 left-0 right-0 bg-gradient-to-b from-accent-brand via-accent-soft to-primary-brand rounded-full transition-transform duration-100 ease-out origin-top shadow-[0_0_8px_rgba(40,194,194,0.4)]"
                style={{ transform: `scaleY(${progress})` }}
              />
            </div>

            {/* Steps Flow */}
            <div className="relative space-y-20 sm:space-y-28 lg:space-y-32">
              {STEPS.map((step, idx) => (
                <TimelineStep key={step.step} step={step} index={idx} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Final CTA Section ──────────────────────────────── */}
      <section className="bg-primary-brand py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-surface-brand tracking-tight leading-tight">
            Begin your medical consultation today
          </h2>

          <p className="mt-5 text-base sm:text-lg text-surface-brand/80 leading-relaxed max-w-xl mx-auto">
            Our doctor-led service is discreet, transparent, and regulated by the GPhC and Healthcare Inspectorate Wales.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/treatments"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-accent-brand px-8 py-4 text-sm font-bold text-primary-brand shadow-lg shadow-accent-brand/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl cursor-pointer"
            >
              <span>Start Your Consultation</span>
              <ArrowRight className="size-4" />
            </Link>

            <Link
              href="/treatments"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-surface-brand/25 px-8 py-4 text-sm font-bold text-surface-brand transition-colors duration-200 hover:border-accent-brand hover:text-accent-brand cursor-pointer"
            >
              Explore All Treatments
            </Link>
          </div>
        </div>
      </section>

      {/* Standard Safety Strip */}
      <SafetyStrip />
    </div>
  );
}

/* ─── Individual Timeline Step Component ──────────────────── */

function TimelineStep({ step, index }: { step: Step; index: number }) {
  const { ref, isVisible } = useScrollReveal(0.18);

  // Step 1 (idx 0) is Left-column (text aligned right towards center)
  // Step 2 (idx 1) is Right-column (text aligned left towards center)
  // Step 3 (idx 2) is Left-column (text aligned right towards center)
  // Step 4 (idx 3) is Right-column (text aligned left towards center)
  // Alternates seamlessly through all 7 steps
  const isLeft = index % 2 === 0;

  return (
    <div ref={ref} className="relative group">
      {/* ─── Desktop 2-Column Alternating Grid ─── */}
      <div className="hidden lg:grid lg:grid-cols-2 items-start">
        {/* Left Column Content (Steps 1, 3, 5, 7) */}
        {isLeft ? (
          <div
            className={`
              pr-16 text-right transition-all duration-700 ease-out
              ${isVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-8"}
            `}
          >
            <div className="inline-flex items-center gap-2 mb-3 flex-row-reverse">
              <span className="text-xs font-mono font-bold tracking-widest uppercase text-accent-brand">
                Step 0{step.step}
              </span>
              <span className="h-px w-8 bg-accent-brand/40" />
              <span className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                {step.label}
              </span>
            </div>

            <h2 className="text-2xl lg:text-[2rem] font-extrabold text-ink-primary leading-snug tracking-tight">
              {step.title}
            </h2>

            <p className="mt-4 text-base text-ink-secondary leading-relaxed ml-auto max-w-md">
              {step.desc}
            </p>
          </div>
        ) : (
          <div className="pr-16" aria-hidden="true" />
        )}

        {/* Right Column Content (Steps 2, 4, 6) */}
        {!isLeft ? (
          <div
            className={`
              pl-16 text-left transition-all duration-700 ease-out
              ${isVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-8"}
            `}
          >
            <div className="inline-flex items-center gap-2 mb-3">
              <span className="text-xs font-mono font-bold tracking-widest uppercase text-accent-brand">
                Step 0{step.step}
              </span>
              <span className="h-px w-8 bg-accent-brand/40" />
              <span className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                {step.label}
              </span>
            </div>

            <h2 className="text-2xl lg:text-[2rem] font-extrabold text-ink-primary leading-snug tracking-tight">
              {step.title}
            </h2>

            <p className="mt-4 text-base text-ink-secondary leading-relaxed mr-auto max-w-md">
              {step.desc}
            </p>
          </div>
        ) : (
          <div className="pl-16" aria-hidden="true" />
        )}
      </div>

      {/* ─── Desktop Center Node ─── */}
      <div
        className={`
          hidden lg:flex absolute left-1/2 top-1 -translate-x-1/2 z-10
          items-center justify-center
          transition-all duration-500 ease-out delay-75
          ${isVisible ? "opacity-100 scale-100" : "opacity-0 scale-75"}
        `}
      >
        <div className="relative">
          {/* Subtle Ambient Radial Glow */}
          <div
            className={`
              absolute -inset-2.5 rounded-full transition-opacity duration-700 pointer-events-none
              ${isVisible ? "opacity-100" : "opacity-0"}
            `}
            style={{
              background: "radial-gradient(circle, rgba(40, 194, 194, 0.25) 0%, transparent 70%)",
            }}
          />

          {/* Center Circular Node */}
          <div className="relative size-11 rounded-full bg-surface-brand border-2 border-accent-brand flex items-center justify-center shadow-xs transition-transform duration-300 group-hover:scale-110 group-hover:border-accent-soft">
            <span className="text-sm font-extrabold font-mono text-primary-brand">
              {step.step}
            </span>
          </div>
        </div>
      </div>

      {/* ─── Mobile Layout ─── */}
      <div className="lg:hidden pl-12 sm:pl-14">
        {/* Mobile Left Node */}
        <div
          className={`
            absolute left-5 sm:left-6 top-1 -translate-x-1/2 z-10
            transition-all duration-500 ease-out
            ${isVisible ? "opacity-100 scale-100" : "opacity-0 scale-75"}
          `}
        >
          <div className="size-10 rounded-full bg-surface-brand border-2 border-accent-brand flex items-center justify-center shadow-xs">
            <span className="text-xs font-extrabold font-mono text-primary-brand">
              {step.step}
            </span>
          </div>
        </div>

        {/* Mobile Content (Clean Left Alignment for Readability) */}
        <div
          className={`
            transition-all duration-700 ease-out
            ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}
          `}
        >
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-xs font-mono font-bold tracking-widest uppercase text-accent-brand">
              Step 0{step.step}
            </span>
            <span className="h-px flex-1 max-w-10 bg-accent-brand/30" />
            <span className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
              {step.label}
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-ink-primary leading-snug tracking-tight">
            {step.title}
          </h2>

          <p className="mt-2.5 text-sm sm:text-base text-ink-secondary leading-relaxed">
            {step.desc}
          </p>
        </div>
      </div>
    </div>
  );
}
