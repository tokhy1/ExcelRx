"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Stethoscope,
  ShieldCheck,
  UserCheck,
  ClipboardList,
  User,
  PackageCheck,
  Headphones,
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  Clock,
  Truck,
  Phone,
  Lock,
  FileCheck,
  AlertCircle,
  Building2,
  Sparkles,
} from "lucide-react";
import { SafetyStrip } from "@excelrx/ui";

interface Step {
  step: number;
  label: string;
  title: string;
  desc: string;
  badge: string;
  timeEstimate: string;
  clinicalNote: string;
}

const STEPS: Step[] = [
  {
    step: 1,
    label: "Condition Selection",
    title: "You choose the condition you need help with",
    desc: "Each of our clinical services has its own consultation. Choose the category that matches your medical needs.",
    badge: "Initial Step",
    timeEstimate: "~1 minute",
    clinicalNote: "Targeted clinical protocols tailored to each specific condition",
  },
  {
    step: 2,
    label: "Eligibility Check",
    title: "We check a few things first",
    desc: "Before any clinical questions, we confirm you are 18 or over, live in the UK, and that the consultation is for yourself.",
    badge: "Safety Gate",
    timeEstimate: "30 seconds",
    clinicalNote: "Statutory age & residency safety requirements under UK pharmaceutical law",
  },
  {
    step: 3,
    label: "Identity Verification",
    title: "We verify who you are",
    desc: "We verify your identity before supplying any medication. This ensures patient safety and statutory compliance. It takes under two minutes.",
    badge: "Patient Safety",
    timeEstimate: "< 2 minutes",
    clinicalNote: "Bank-grade encrypted identity check adhering to GPhC remote prescribing standards",
  },
  {
    step: 4,
    label: "Medical Consultation",
    title: "You complete the online questionnaire",
    desc: "You answer questions about your symptoms, medical history, concurrent conditions, and any prescription medications you take.",
    badge: "Clinical Intake",
    timeEstimate: "3–5 minutes",
    clinicalNote: "Contraindication screening and allergy review to protect your health",
  },
  {
    step: 5,
    label: "Doctor Review",
    title: "A GMC doctor reviews your answers",
    desc: "Your consultation is assessed by Dr Zubair Gani Wani (GMC #7042110) or our registered medical team to determine if treatment is clinically appropriate.",
    badge: "Doctor Assessed",
    timeEstimate: "Within few hours",
    clinicalNote: "Every decision made by an accountable GMC-registered doctor — never an automated algorithm",
  },
  {
    step: 6,
    label: "Pharmacy & Delivery",
    title: "Our pharmacy dispenses and sends it",
    desc: "If approved, our Cardiff pharmacy team dispenses your prescription under Superintendent Pharmacist supervision. It is dispatched in plain packaging via Royal Mail or DPD.",
    badge: "Discreet Dispatch",
    timeEstimate: "Fast UK Delivery",
    clinicalNote: "Superintendent Pharmacist Majd Aljeroudi (GPhC #2231157) oversight with tracked courier service",
  },
  {
    step: 7,
    label: "Ongoing Support",
    title: "We stay available throughout",
    desc: "You can message our healthcare team through your patient portal or phone us on 029 2264 5305. We reply to all patient queries within 48 hours.",
    badge: "Continuous Care",
    timeEstimate: "Always Available",
    clinicalNote: "Clinical follow-ups, side effect advice, and direct consultation support",
  },
];

const FAQS = [
  {
    q: "How long does a doctor review take?",
    a: "Most medical consultations are reviewed by our GMC-registered clinician within a few hours of submission during working hours. If approved before our daily dispatch cut-off, your prescription is dispensed the very same day.",
  },
  {
    q: "What does the packaging look like?",
    a: "All medication is shipped in plain, unmarked, tamper-evident packaging with no mention of 'pharmacy', 'Excel Rx', or the medication inside. Your privacy and discretion are strictly protected.",
  },
  {
    q: "What happens if treatment is not suitable for me?",
    a: "If our doctor decides that medication cannot be safely prescribed online based on your medical history or symptoms, we will explain the medical reasons clearly and direct you to the most appropriate local NHS or GP care. You will not be charged for medication that is not dispensed.",
  },
  {
    q: "Will my GP be informed about my treatment?",
    a: "We strongly recommend keeping your GP informed for continuity of care and patient safety. With your consent, we send a notification of your consultation and treatment directly to your registered GP practice.",
  },
  {
    q: "Can I speak directly to the pharmacist or doctor?",
    a: "Yes. Our Cardiff clinical pharmacy team is available Monday to Friday on 029 2264 5305. You can also send a direct confidential message to the clinical team via your secure patient portal at any time.",
  },
];

export default function HowItWorksClient() {
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Track which step is currently in viewport view
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + window.innerHeight * 0.38;
      for (let i = stepRefs.current.length - 1; i >= 0; i--) {
        const el = stepRefs.current[i];
        if (el && el.offsetTop <= scrollPosition) {
          setActiveStep(i);
          break;
        }
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToStep = (index: number) => {
    const target = stepRefs.current[index];
    if (!target) return;
    const offset = 140; // account for sticky header & progress bar
    const bodyRect = document.body.getBoundingClientRect().top;
    const elementRect = target.getBoundingClientRect().top;
    const elementPosition = elementRect - bodyRect;
    const offsetPosition = elementPosition - offset;

    window.scrollTo({
      top: offsetPosition,
      behavior: "smooth",
    });
  };

  return (
    <div className="bg-surface-brand text-ink-primary min-h-screen">
      {/* ─── Hero Section ───────────────────────────────────── */}
      <section className="relative overflow-hidden pt-36 pb-16 sm:pt-44 sm:pb-24 border-b border-slate-200/60">
        {/* Subtle background ambient glow */}
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-gradient-to-r from-accent-brand/12 via-accent-soft/10 to-primary-brand/06 rounded-full blur-[110px] pointer-events-none -z-10" />

        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-accent-brand/10 border border-accent-brand/25 px-4 py-1.5 text-xs font-bold text-ink-primary mb-6 shadow-xs animate-fade-in">
            <span className="size-2 rounded-full bg-accent-brand animate-pulse" />
            <span>Transparent Clinical Service Model</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary sm:text-5xl lg:text-6xl leading-[1.12]">
            Healthcare, clear from{" "}
            <span className="text-accent-brand">start to finish</span>.
          </h1>

          <p className="mx-auto mt-6 max-w-3xl text-base sm:text-lg lg:text-xl text-ink-secondary leading-relaxed">
            We want you to know exactly what happens before you start — what we ask you, who assesses your medical answers, and how your medicine is dispensed and delivered.
          </p>

          {/* Clinical Accreditation Badges */}
          <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-4xl mx-auto">
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-surface-light p-3.5 shadow-xs">
              <Building2 className="size-4 text-accent-brand shrink-0" />
              <span className="text-xs font-semibold text-ink-secondary text-left leading-tight">
                GPhC Registered<br />
                <strong className="text-ink-primary">#9013248</strong>
              </span>
            </div>

            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-surface-light p-3.5 shadow-xs">
              <Stethoscope className="size-4 text-accent-brand shrink-0" />
              <span className="text-xs font-semibold text-ink-secondary text-left leading-tight">
                Doctor Assessed<br />
                <strong className="text-ink-primary">GMC Reg. Clinicians</strong>
              </span>
            </div>

            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-surface-light p-3.5 shadow-xs">
              <Lock className="size-4 text-accent-brand shrink-0" />
              <span className="text-xs font-semibold text-ink-secondary text-left leading-tight">
                Secure & Discreet<br />
                <strong className="text-ink-primary">256-bit Encrypted</strong>
              </span>
            </div>

            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-surface-light p-3.5 shadow-xs">
              <Truck className="size-4 text-accent-brand shrink-0" />
              <span className="text-xs font-semibold text-ink-secondary text-left leading-tight">
                Tracked UK Delivery<br />
                <strong className="text-ink-primary">Royal Mail & DPD</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Sticky Journey Quick Navigation Bar ────────────── */}
      <div className="sticky top-20 z-30 bg-surface-brand/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-3 overflow-x-auto no-scrollbar gap-2 sm:gap-4">
            <span className="text-xs font-mono font-bold text-ink-muted uppercase tracking-wider hidden md:inline-flex items-center gap-2 shrink-0">
              <span className="size-2 rounded-full bg-accent-brand" />
              Journey Steps
            </span>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap w-full md:w-auto justify-start md:justify-center">
              {STEPS.map((s, idx) => {
                const isActive = activeStep === idx;
                const isPassed = activeStep > idx;

                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => scrollToStep(idx)}
                    className={`group flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      isActive
                        ? "bg-primary-brand text-surface-brand shadow-sm"
                        : isPassed
                        ? "bg-accent-brand/15 text-primary-brand hover:bg-accent-brand/25"
                        : "bg-surface-light border border-slate-200 text-ink-muted hover:border-accent-brand hover:text-ink-primary"
                    }`}
                  >
                    <span
                      className={`size-4 rounded-full flex items-center justify-center text-[10px] font-extrabold ${
                        isActive
                          ? "bg-accent-brand text-primary-brand"
                          : isPassed
                          ? "bg-accent-brand text-white"
                          : "bg-slate-200 text-ink-muted"
                      }`}
                    >
                      {isPassed ? "✓" : s.step}
                    </span>
                    <span className="whitespace-nowrap">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ─── Main Animated Connected Journey ────────────────── */}
      <section className="relative py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* Central timeline track container */}
          <div className="relative">
            {/* Continuous vertical timeline connector for desktop */}
            <div
              className="hidden lg:block absolute left-1/2 top-10 bottom-10 w-0.5 -translate-x-1/2 bg-gradient-to-b from-accent-brand via-accent-soft to-primary-brand/30 pointer-events-none"
              aria-hidden="true"
            />

            {/* Continuous vertical timeline connector for mobile */}
            <div
              className="lg:hidden absolute left-6 top-10 bottom-10 w-0.5 bg-gradient-to-b from-accent-brand via-accent-soft to-primary-brand/30 pointer-events-none"
              aria-hidden="true"
            />

            {/* The 7 Steps */}
            <div className="space-y-16 sm:space-y-24">
              {STEPS.map((s, idx) => {
                const isEven = idx % 2 === 0;
                const isActive = activeStep === idx;
                const isCompleted = activeStep > idx;

                return (
                  <div
                    key={s.step}
                    ref={(el) => {
                      stepRefs.current[idx] = el;
                    }}
                    className={`relative scroll-mt-36 transition-all duration-500 ${
                      isActive ? "opacity-100" : "opacity-90"
                    }`}
                  >
                    {/* Center Node Indicator (Desktop) */}
                    <div className="hidden lg:flex absolute left-1/2 top-8 -translate-x-1/2 z-20 items-center justify-center">
                      <div
                        className={`size-12 rounded-full border-4 flex items-center justify-center font-extrabold font-mono text-sm transition-all duration-500 ${
                          isActive
                            ? "bg-primary-brand border-accent-brand text-surface-brand shadow-[0_0_24px_rgba(40,194,194,0.55)] scale-110"
                            : isCompleted
                            ? "bg-accent-brand border-surface-light text-primary-brand shadow-sm"
                            : "bg-surface-light border-slate-300 text-ink-muted"
                        }`}
                      >
                        {isCompleted ? "✓" : `0${s.step}`}
                      </div>
                    </div>

                    {/* Left Node Indicator (Mobile) */}
                    <div className="lg:hidden absolute left-6 top-6 -translate-x-1/2 z-20 flex items-center justify-center">
                      <div
                        className={`size-10 rounded-full border-3 flex items-center justify-center font-extrabold font-mono text-xs transition-all duration-500 ${
                          isActive
                            ? "bg-primary-brand border-accent-brand text-surface-brand shadow-md scale-105"
                            : isCompleted
                            ? "bg-accent-brand border-surface-light text-primary-brand shadow-xs"
                            : "bg-surface-light border-slate-300 text-ink-muted"
                        }`}
                      >
                        {isCompleted ? "✓" : `0${s.step}`}
                      </div>
                    </div>

                    {/* Step Card Content and Visual Representation */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center pl-14 lg:pl-0">
                      {/* Left Column (Desktop) */}
                      <div className={isEven ? "lg:text-right lg:pr-14" : "lg:order-2 lg:text-left lg:pl-14"}>
                        <div className="inline-flex items-center gap-2 rounded-full bg-surface-light border border-slate-200 px-3.5 py-1 text-xs font-mono font-bold text-accent-brand mb-3 shadow-2xs">
                          <span className="size-1.5 rounded-full bg-accent-brand" />
                          <span>STEP 0{s.step} • {s.badge}</span>
                        </div>

                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink-primary tracking-tight leading-tight">
                          {s.title}
                        </h2>

                        <p className="mt-4 text-base sm:text-lg text-ink-secondary leading-relaxed">
                          {s.desc}
                        </p>

                        <div className={`mt-6 flex flex-wrap gap-3 ${isEven ? "lg:justify-end" : "lg:justify-start"}`}>
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted bg-surface-light border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs">
                            <Clock className="size-3.5 text-accent-brand" />
                            <span>{s.timeEstimate}</span>
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-brand bg-accent-brand/10 border border-accent-brand/20 rounded-lg px-3 py-1.5">
                            <ShieldCheck className="size-3.5 text-accent-brand" />
                            <span>{s.clinicalNote}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right Column / Dedicated Visual Component */}
                      <div className={isEven ? "lg:order-2 lg:pl-14" : "lg:order-1 lg:pr-14"}>
                        <StepVisualGraphic stepNumber={s.step} isActive={isActive} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Clinical Transparency: "Sometimes the safest answer is no" ─── */}
      <section className="relative overflow-hidden bg-primary-brand text-surface-brand py-20 sm:py-28">
        <div className="absolute top-0 right-0 w-96 h-96 bg-accent-brand/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-accent-soft/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full bg-surface-brand/10 border border-surface-brand/20 px-4 py-1 text-xs font-bold text-accent-soft mb-4">
              <AlertCircle className="size-3.5" />
              <span>Patient Safety First</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-surface-brand leading-tight">
              Sometimes the safest answer is no.
            </h2>

            <p className="mt-6 text-base sm:text-lg text-surface-brand/85 leading-relaxed">
              There are conditions that cannot be assessed safely online without an in-person physical examination, and treatments that may not be suitable for your specific medical history. If our doctor determines we cannot safely prescribe, we explain why in plain English and signpost you to local NHS or emergency care.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-surface-brand/15 bg-surface-brand/5 p-8 backdrop-blur-xs">
              <div className="size-10 rounded-2xl bg-accent-soft/20 flex items-center justify-center text-accent-soft mb-4">
                <CheckCircle2 className="size-5" />
              </div>
              <h3 className="text-xl font-extrabold text-surface-brand">When Online Treatment is Right</h3>
              <ul className="mt-4 space-y-3 text-sm text-surface-brand/80">
                <li className="flex items-start gap-2.5">
                  <span className="text-accent-soft mt-0.5">✓</span>
                  <span>Clear, non-acute symptoms covered by approved UK clinical protocols.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-accent-soft mt-0.5">✓</span>
                  <span>Patient identity and age verified according to GPhC guidance.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-accent-soft mt-0.5">✓</span>
                  <span>No contraindications or dangerous drug-to-drug interactions identified.</span>
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border border-surface-brand/15 bg-surface-brand/5 p-8 backdrop-blur-xs">
              <div className="size-10 rounded-2xl bg-rose-400/20 flex items-center justify-center text-rose-300 mb-4">
                <AlertCircle className="size-5" />
              </div>
              <h3 className="text-xl font-extrabold text-surface-brand">When We Refer to the NHS</h3>
              <ul className="mt-4 space-y-3 text-sm text-surface-brand/80">
                <li className="flex items-start gap-2.5">
                  <span className="text-rose-300 mt-0.5">!</span>
                  <span>Severe, unexplained, or worsening red-flag medical symptoms.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-rose-300 mt-0.5">!</span>
                  <span>Conditions requiring hands-on physical exams, blood tests, or ECGs.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-rose-300 mt-0.5">!</span>
                  <span>Patients taking medications that would create unacceptable clinical risks.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Frequently Asked Questions Accordion ────────────── */}
      <section className="py-20 sm:py-28 border-b border-slate-200/60 bg-surface-light">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-accent-brand">
              Questions & Answers
            </p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold text-ink-primary tracking-tight">
              Frequently asked questions
            </h2>
            <p className="mt-4 text-base text-ink-secondary">
              Everything you need to know about our doctor review, pharmacy dispensing, and delivery process.
            </p>
          </div>

          <div className="mt-12 space-y-4">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-surface-brand overflow-hidden transition-all duration-200"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between p-6 text-left focus:outline-none cursor-pointer"
                  >
                    <span className="text-base sm:text-lg font-bold text-ink-primary">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`size-5 text-accent-brand shrink-0 transition-transform duration-300 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-6 pt-1 text-sm sm:text-base text-ink-secondary leading-relaxed border-t border-slate-200/60">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Final CTA Section ──────────────────────────────── */}
      <section className="bg-surface-brand py-20 sm:py-28">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-accent-brand/10 border border-accent-brand/20 px-3.5 py-1 text-xs font-bold text-accent-brand mb-4">
            <Sparkles className="size-3.5" />
            <span>Ready to Begin?</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-ink-primary tracking-tight">
            Begin your medical consultation today
          </h2>

          <p className="mt-4 text-base sm:text-lg text-ink-secondary max-w-2xl mx-auto leading-relaxed">
            Our doctor-led service is discreet, transparent, and regulated by the General Pharmaceutical Council (GPhC) and Healthcare Inspectorate Wales (HIW).
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/treatments"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand px-8 py-4 text-sm font-bold text-surface-brand shadow-lg shadow-primary-brand/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent-brand hover:text-ink-primary hover:shadow-xl"
            >
              <span>Start Your Consultation</span>
              <ArrowRight className="size-4" />
            </Link>

            <Link
              href="/treatments"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border-2 border-primary-brand/25 bg-surface-light px-8 py-4 text-sm font-bold text-ink-primary transition-colors duration-200 hover:border-accent-brand hover:text-accent-brand"
            >
              <span>Explore All Treatments</span>
            </Link>
          </div>

          <div className="mt-8 flex items-center justify-center gap-6 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-accent-brand" />
              No blanket approvals
            </span>
            <span className="flex items-center gap-1.5">
              <Truck className="size-4 text-accent-brand" />
              Discreet plain packaging
            </span>
            <span className="flex items-center gap-1.5">
              <Phone className="size-4 text-accent-brand" />
              Call 029 2264 5305
            </span>
          </div>
        </div>
      </section>

      {/* Standard Safety Strip */}
      <SafetyStrip />
    </div>
  );
}

/**
 * Custom Interactive Visual Representation for each of the 7 clinical steps
 */
function StepVisualGraphic({ stepNumber, isActive }: { stepNumber: number; isActive: boolean }) {
  const [selectedCategory, setSelectedCategory] = useState(0);

  // Step 1: Condition Selector Interactive Card
  if (stepNumber === 1) {
    const categories = [
      { name: "Weight Management", sub: "GLP-1 & Clinical Support", tag: "Doctor Consult" },
      { name: "Men's Health", sub: "Confidential Clinical Care", tag: "Discreet Delivery" },
      { name: "Hair Loss", sub: "Evidence-Based Solutions", tag: "GMC Reviewed" },
    ];

    return (
      <div className="rounded-3xl border border-slate-200/90 bg-surface-light p-6 sm:p-7 shadow-sm hover:shadow-md transition-all">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-accent-brand/10 flex items-center justify-center text-accent-brand">
              <ClipboardList className="size-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-primary">Clinical Service Catalog</div>
              <div className="text-[11px] text-ink-muted">Select your treatment area</div>
            </div>
          </div>
          <span className="rounded-full bg-accent-soft/15 px-2.5 py-0.5 text-[10px] font-bold text-accent-soft">
            Live Intake
          </span>
        </div>

        <div className="space-y-2.5">
          {categories.map((cat, idx) => {
            const isSel = selectedCategory === idx;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => setSelectedCategory(idx)}
                className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                  isSel
                    ? "bg-primary-brand text-surface-brand border-primary-brand shadow-xs"
                    : "bg-surface-brand/60 border-slate-200/80 hover:border-accent-brand text-ink-primary"
                }`}
              >
                <div>
                  <div className="text-xs font-bold">{cat.name}</div>
                  <div className={`text-[11px] ${isSel ? "text-surface-brand/80" : "text-ink-muted"}`}>
                    {cat.sub}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isSel ? "bg-accent-brand text-primary-brand" : "bg-slate-200/70 text-ink-secondary"
                  }`}
                >
                  {cat.tag}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-ink-muted">
          <span>✓ Doctor reviews every request</span>
          <span className="text-accent-brand font-bold">~3 mins intake</span>
        </div>
      </div>
    );
  }

  // Step 2: Eligibility Check Card
  if (stepNumber === 2) {
    return (
      <div className="rounded-3xl border border-slate-200/90 bg-surface-light p-6 sm:p-7 shadow-sm hover:shadow-md transition-all">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-accent-brand/10 flex items-center justify-center text-accent-brand">
              <ShieldCheck className="size-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-primary">Statutory Eligibility Check</div>
              <div className="text-[11px] text-ink-muted">Safety verification gate</div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-accent-brand uppercase">Verified</span>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-surface-brand/60 border border-slate-200/80">
            <div className="size-6 rounded-full bg-accent-soft text-white flex items-center justify-center text-xs font-bold shrink-0">
              ✓
            </div>
            <div className="flex-1">
              <div className="text-xs font-bold text-ink-primary">Age 18 or Over</div>
              <div className="text-[11px] text-ink-muted">Confirmed via adult identification criteria</div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-2xl bg-surface-brand/60 border border-slate-200/80">
            <div className="size-6 rounded-full bg-accent-soft text-white flex items-center justify-center text-xs font-bold shrink-0">
              ✓
            </div>
            <div className="flex-1">
              <div className="text-xs font-bold text-ink-primary">Resident in the United Kingdom</div>
              <div className="text-[11px] text-ink-muted">Prescriptions only dispatched within the UK</div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-2xl bg-surface-brand/60 border border-slate-200/80">
            <div className="size-6 rounded-full bg-accent-soft text-white flex items-center justify-center text-xs font-bold shrink-0">
              ✓
            </div>
            <div className="flex-1">
              <div className="text-xs font-bold text-ink-primary">Consulting for Yourself</div>
              <div className="text-[11px] text-ink-muted">Prescriptions cannot be requested on behalf of others</div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 text-center text-[11px] font-semibold text-accent-brand">
          GPhC Safe Remote Prescribing Standard Met
        </div>
      </div>
    );
  }

  // Step 3: Identity Verification
  if (stepNumber === 3) {
    return (
      <div className="rounded-3xl border border-slate-200/90 bg-surface-light p-6 sm:p-7 shadow-sm hover:shadow-md transition-all">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-accent-brand/10 flex items-center justify-center text-accent-brand">
              <UserCheck className="size-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-primary">Secure Patient Verification</div>
              <div className="text-[11px] text-ink-muted">Automated identity check</div>
            </div>
          </div>
          <span className="rounded-full bg-accent-brand/10 text-accent-brand font-mono text-[10px] font-bold px-2 py-0.5">
            &lt; 2 Minutes
          </span>
        </div>

        <div className="rounded-2xl border border-dashed border-accent-brand/40 bg-accent-brand/5 p-4 text-center">
          <div className="size-12 rounded-full bg-primary-brand text-surface-brand mx-auto flex items-center justify-center mb-2 shadow-xs">
            <Lock className="size-5 text-accent-brand" />
          </div>
          <div className="text-xs font-extrabold text-ink-primary">256-Bit Encrypted ID Check</div>
          <div className="text-[11px] text-ink-secondary mt-1">
            Matches full legal name, date of birth, and UK address with electoral or credit reference data.
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-surface-light border border-slate-200 px-3 py-1 text-[10px] font-bold text-primary-brand shadow-2xs">
            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
            No hard credit footprint
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px] text-ink-muted">
          <span>GDPR Compliant & Protected</span>
          <span className="font-semibold text-primary-brand">GPhC Mandatory Check</span>
        </div>
      </div>
    );
  }

  // Step 4: Medical Questionnaire
  if (stepNumber === 4) {
    return (
      <div className="rounded-3xl border border-slate-200/90 bg-surface-light p-6 sm:p-7 shadow-sm hover:shadow-md transition-all">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-accent-brand/10 flex items-center justify-center text-accent-brand">
              <FileCheck className="size-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-primary">Clinical Questionnaire</div>
              <div className="text-[11px] text-ink-muted">Safety and contraindication screening</div>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 text-ink-muted text-[10px] font-mono font-bold px-2 py-0.5">
            Question 4 of 9
          </span>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-surface-brand/70 border border-slate-200/80">
            <div className="text-xs font-bold text-ink-primary mb-2">
              Do you take any regular prescription medications?
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-accent-brand bg-accent-brand/10 p-2 text-center text-xs font-bold text-primary-brand flex items-center justify-center gap-1">
                <CheckCircle2 className="size-3.5 text-accent-brand" /> Yes, disclosed
              </div>
              <div className="rounded-xl border border-slate-200 bg-surface-light p-2 text-center text-xs font-semibold text-ink-muted">
                No
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/60 text-[11px] text-ink-muted">
            <span className="font-bold text-ink-primary">Clinical note:</span> Disclosing medications allows our prescribing doctor to verify safe interactions.
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-ink-muted">
          <span>All answers confidential</span>
          <span className="text-accent-brand font-bold">Encrypted intake</span>
        </div>
      </div>
    );
  }

  // Step 5: Doctor Review
  if (stepNumber === 5) {
    return (
      <div className="rounded-3xl border border-slate-200/90 bg-surface-light p-6 sm:p-7 shadow-sm hover:shadow-md transition-all">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-accent-brand/10 flex items-center justify-center text-accent-brand">
              <Stethoscope className="size-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-primary">Clinician Assessment</div>
              <div className="text-[11px] text-ink-muted">Independent doctor review</div>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5">
            GMC Licensed
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-surface-brand p-4">
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-full bg-primary-brand text-surface-brand flex items-center justify-center font-bold text-sm shrink-0 border-2 border-accent-brand">
              <User className="size-6 text-accent-brand" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-ink-primary">Dr Zubair Gani Wani</div>
              <div className="text-[11px] text-ink-secondary">Independent Prescribing Doctor</div>
              <div className="text-[10px] font-mono font-bold text-accent-brand mt-0.5">GMC #7042110</div>
            </div>
          </div>

          <div className="mt-3.5 space-y-1.5 border-t border-slate-200/70 pt-3 text-[11px] text-ink-secondary">
            <div className="flex items-center gap-2">
              <span className="text-accent-soft font-bold">✓</span>
              <span>Patient answers clinically validated</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-accent-soft font-bold">✓</span>
              <span>Contraindication database verified</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-accent-soft font-bold">✓</span>
              <span>Digital prescription authorized & signed</span>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-2 text-center text-[11px] text-ink-muted font-medium">
          Assessed by a named UK doctor — never an automated bot
        </div>
      </div>
    );
  }

  // Step 6: Pharmacy & Delivery
  if (stepNumber === 6) {
    return (
      <div className="rounded-3xl border border-slate-200/90 bg-surface-light p-6 sm:p-7 shadow-sm hover:shadow-md transition-all">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-accent-brand/10 flex items-center justify-center text-accent-brand">
              <PackageCheck className="size-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-ink-primary">Pharmacy & Dispatch</div>
              <div className="text-[11px] text-ink-muted">Registered Cardiff premises</div>
            </div>
          </div>
          <span className="rounded-full bg-accent-brand/10 text-accent-brand font-mono text-[10px] font-bold px-2 py-0.5">
            GPhC 9013248
          </span>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-surface-brand/70 border border-slate-200/80">
            <div className="text-xs font-bold text-ink-primary">Superintendent Pharmacist Oversight</div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              Majd Aljeroudi (GPhC #2231157) supervises dispensing and batch verification.
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <Truck className="size-5 text-accent-brand shrink-0" />
            <div className="flex-1">
              <div className="text-xs font-bold text-ink-primary">Plain, Sealed Packaging</div>
              <div className="text-[11px] text-ink-muted">No external pharmacy or medical labels</div>
            </div>
            <span className="text-[10px] font-bold text-primary-brand bg-accent-brand/20 px-2 py-0.5 rounded-md">
              Tracked 24
            </span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-ink-muted">
          <span>Royal Mail & DPD Tracked</span>
          <span className="font-semibold text-primary-brand">Delivered to your door</span>
        </div>
      </div>
    );
  }

  // Step 7: Ongoing Support
  return (
    <div className="rounded-3xl border border-slate-200/90 bg-surface-light p-6 sm:p-7 shadow-sm hover:shadow-md transition-all">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-xl bg-accent-brand/10 flex items-center justify-center text-accent-brand">
            <Headphones className="size-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-ink-primary">Ongoing Patient Care</div>
            <div className="text-[11px] text-ink-muted">Clinical support team</div>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 border border-emerald-200">
          Continuous
        </span>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-surface-brand/70 border border-slate-200/80">
          <div className="flex items-center gap-2.5">
            <Phone className="size-4 text-accent-brand" />
            <div>
              <div className="text-xs font-bold text-ink-primary">Direct Pharmacy Helpline</div>
              <div className="text-[11px] text-ink-muted">Mon–Fri 9am–5pm</div>
            </div>
          </div>
          <a
            href="tel:02922645305"
            className="text-xs font-bold text-primary-brand hover:text-accent-brand font-mono"
          >
            029 2264 5305
          </a>
        </div>

        <div className="p-3.5 rounded-2xl bg-surface-brand/70 border border-slate-200/80">
          <div className="text-xs font-bold text-ink-primary">Direct Portal Messaging</div>
          <div className="text-[11px] text-ink-muted mt-0.5">
            Message the prescribing doctor or pharmacy team with questions about side effects or dosages.
          </div>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-ink-muted">
        <span>Reply within 48 hours</span>
        <span className="text-accent-brand font-bold">Always Available</span>
      </div>
    </div>
  );
}
