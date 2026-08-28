"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SafetyStrip } from "@excelrx/ui";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const handler = (e: MediaQueryListEvent | MediaQueryList) =>
      setIsMobile(e.matches);
    handler(mq);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [breakpoint]);
  return isMobile;
}

const STEPS = [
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

const STEP_RANGES = [
  [0.0, 0.14],
  [0.14, 0.28],
  [0.28, 0.4],
  [0.4, 0.55],
  [0.55, 0.68],
  [0.68, 0.84],
  [0.84, 1.0],
];

const TOTAL_FRAMES = 192;
const FRAME_WIDTH = 1280;
const FRAME_HEIGHT = 720;

function getFrameUrl(index: number): string {
  const num = String(index + 1).padStart(4, "0");
  return `/media/frames/frame_${num}.webp`;
}

export default function HowItWorksClient() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<(HTMLImageElement | null)[]>(new Array(TOTAL_FRAMES).fill(null));
  const lastRenderedFrameRef = useRef<number>(-1);
  const activeStepRef = useRef(0);
  const targetProgressRef = useRef(0);
  const currentProgressRef = useRef(0);

  const [activeStep, setActiveStep] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const isMobile = useIsMobile();

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const getLoadedFrame = useCallback(
    (idx: number): { img: HTMLImageElement | null; isExact: boolean } => {
      const frames = framesRef.current;
      const direct = frames[idx];
      if (direct && direct.complete && direct.naturalWidth !== 0) {
        return { img: direct, isExact: true };
      }

      for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
        const prev = frames[idx - offset];
        if (prev && prev.complete && prev.naturalWidth !== 0) return { img: prev, isExact: false };
        const next = frames[idx + offset];
        if (next && next.complete && next.naturalWidth !== 0) return { img: next, isExact: false };
      }
      return { img: null, isExact: false };
    },
    []
  );

  const drawFrame = useCallback(
    (frameIndex: number, force = false) => {
      if (!force && lastRenderedFrameRef.current === frameIndex) {
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return;

      const { img, isExact } = getLoadedFrame(frameIndex);
      if (img && img.complete && img.naturalWidth !== 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.globalAlpha = 1.0;
        ctx.drawImage(img, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
        if (isExact) {
          lastRenderedFrameRef.current = frameIndex;
        }
      }
    },
    [getLoadedFrame]
  );

  const preloadFrame = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= TOTAL_FRAMES || framesRef.current[idx]) return;
      const img = new globalThis.Image();
      framesRef.current[idx] = img;
      img.src = getFrameUrl(idx);
      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().catch(() => {});
        }
        const currentTargetFrame = Math.min(
          TOTAL_FRAMES - 1,
          Math.max(0, Math.round(currentProgressRef.current * (TOTAL_FRAMES - 1)))
        );
        if (currentTargetFrame === idx) {
          drawFrame(idx, true);
        }
      };
    },
    [drawFrame]
  );

  const preloadNearbyWindow = useCallback(
    (centerIdx: number) => {
      const isMobileDevice = window.innerWidth < 768;
      const ahead = isMobileDevice ? 14 : 20;
      const behind = isMobileDevice ? 6 : 10;
      const start = Math.max(0, centerIdx - behind);
      const end = Math.min(TOTAL_FRAMES - 1, centerIdx + ahead);
      for (let i = start; i <= end; i++) {
        preloadFrame(i);
      }
    },
    [preloadFrame]
  );

  useEffect(() => {
    if (prefersReducedMotion) return;

    preloadFrame(0);
    preloadNearbyWindow(0);

    const isMobileDevice = window.innerWidth < 768;
    const batchSize = isMobileDevice ? 16 : 32;
    let loadedIdx = 1;
    let cancelled = false;

    function loadNextBatch() {
      if (cancelled) return;
      const limit = Math.min(TOTAL_FRAMES, loadedIdx + batchSize);
      for (let i = loadedIdx; i < limit; i++) {
        preloadFrame(i);
      }
      loadedIdx = limit;
      if (loadedIdx < TOTAL_FRAMES) {
        if ("requestIdleCallback" in window) {
          (window as unknown as { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(loadNextBatch);
        } else {
          setTimeout(loadNextBatch, 30);
        }
      }
    }

    const timer = setTimeout(loadNextBatch, 20);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [prefersReducedMotion, preloadFrame, preloadNearbyWindow]);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const container = containerRef.current;
    if (!container) return;

    let rafId: number | null = null;
    let isLoopRunning = false;
    let lastTimestamp = performance.now();
    let st: ScrollTrigger | null = null;

    const render = (now: number) => {
      const dt = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;

      const target = targetProgressRef.current;
      const current = currentProgressRef.current;
      const delta = target - current;

      const isMobileDevice = window.innerWidth < 768;
      const decayRate = isMobileDevice ? 28 : 12.5;
      const smoothingFactor = 1 - Math.exp(-decayRate * dt);
      currentProgressRef.current += delta * smoothingFactor;

      const frameIndex = Math.min(
        TOTAL_FRAMES - 1,
        Math.max(0, Math.round(currentProgressRef.current * (TOTAL_FRAMES - 1)))
      );

      drawFrame(frameIndex);

      const curP = currentProgressRef.current;
      for (let i = STEP_RANGES.length - 1; i >= 0; i--) {
        const range = STEP_RANGES[i];
        if (range && curP >= (range[0] ?? 0)) {
          if (activeStepRef.current !== i) {
            activeStepRef.current = i;
            setActiveStep(i);
          }
          break;
        }
      }

      if (Math.abs(target - currentProgressRef.current) < 0.00005) {
        currentProgressRef.current = target;
        drawFrame(Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(target * (TOTAL_FRAMES - 1)))));
        isLoopRunning = false;
        rafId = null;
        return;
      }

      rafId = requestAnimationFrame(render);
    };

    const wakeLoop = () => {
      if (!isLoopRunning) {
        isLoopRunning = true;
        lastTimestamp = performance.now();
        rafId = requestAnimationFrame(render);
      }
    };

    st = ScrollTrigger.create({
      trigger: container,
      start: "top top",
      end: "bottom bottom",
      scrub: false,
      onUpdate: (self) => {
        targetProgressRef.current = self.progress;
        const targetFrame = Math.min(
          TOTAL_FRAMES - 1,
          Math.max(0, Math.round(self.progress * (TOTAL_FRAMES - 1)))
        );
        preloadNearbyWindow(targetFrame);
        wakeLoop();
      },
    });

    wakeLoop();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (st) st.kill();
    };
  }, [prefersReducedMotion, drawFrame, preloadNearbyWindow]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const handler = () => ScrollTrigger.refresh();
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, [prefersReducedMotion]);

  const handleStepClick = useCallback(
    (idx: number) => {
      if (prefersReducedMotion) {
        setActiveStep(idx);
        return;
      }
      const container = containerRef.current;
      if (!container) return;
      const range = STEP_RANGES[idx];
      if (!range) return;
      const containerTop = container.offsetTop;
      const containerHeight = container.offsetHeight - window.innerHeight;
      const midpoint = ((range[0] ?? 0) + (range[1] ?? 1)) / 2;
      const targetScroll = containerTop + containerHeight * midpoint;
      window.scrollTo({ top: targetScroll, behavior: "smooth" });
    },
    [prefersReducedMotion]
  );

  if (prefersReducedMotion) {
    return (
      <>
        <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              How our service works
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink-primary sm:text-4xl lg:text-[2.75rem]">
              A transparent clinical healthcare journey
            </h1>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
              We want you to know exactly what happens before you start, including what we ask you, who makes the decision, and how your medicine is delivered.
            </p>
          </div>
        </section>

        <section className="bg-surface-brand pb-20 sm:pb-28">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
            {STEPS.map((s) => (
              <div
                key={s.step}
                className="flex gap-6 rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-brand to-accent-soft text-lg font-extrabold text-ink-primary">
                  0{s.step}
                </span>
                <div>
                  <h2 className="text-xl font-extrabold text-ink-primary">{s.title}</h2>
                  <p className="mt-2 text-base leading-relaxed text-ink-secondary">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <CtaSection />
        <SafetyStrip />
      </>
    );
  }

  const scrollStageHeight = isMobile ? `${STEPS.length * 50}vh` : `${STEPS.length * 75}vh`;

  return (
    <>
      <div
        ref={containerRef}
        id="how-it-works-cinematic-section"
        className="relative w-full bg-black -mt-24 sm:-mt-28"
        style={{ height: scrollStageHeight }}
      >
        <div className="sticky top-0 left-0 w-full h-screen h-[100dvh] overflow-hidden bg-black select-none">
          {isMobile ? (
            <div className="flex flex-col h-full bg-primary-brand">
              <div className="relative w-full shrink-0" style={{ height: "48dvh" }}>
                <canvas
                  ref={canvasRef}
                  width={FRAME_WIDTH}
                  height={FRAME_HEIGHT}
                  className="absolute inset-0 size-full object-cover"
                  style={{ transform: "translateZ(0)", willChange: "transform" }}
                />
                <div className="absolute top-4 right-4 z-20 flex items-center gap-2 bg-black/60 backdrop-blur-md rounded-full px-3 py-1.5">
                  <span className="size-1.5 rounded-full bg-accent-brand animate-pulse" />
                  <span className="text-accent-brand font-mono text-xs font-semibold tabular-nums">
                    0{activeStep + 1} / 07
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 py-3 bg-primary-brand shrink-0">
                {STEPS.map((s, i) => {
                  const isActive = i === activeStep;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => handleStepClick(i)}
                      className="flex items-center justify-center p-1 focus:outline-none"
                      aria-label={`Step ${s.step}: ${s.label}`}
                    >
                      <span
                        className={`rounded-full transition-all duration-300 ${
                          isActive
                            ? "w-6 h-2 bg-accent-brand shadow-[0_0_8px_rgba(40,194,194,0.7)]"
                            : i < activeStep
                            ? "w-2 h-2 bg-accent-brand/50"
                            : "w-2 h-2 bg-white/25"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 bg-primary-brand px-5 pb-6 overflow-hidden relative">
                <div className="relative h-full">
                  {STEPS.map((s, i) => {
                    const isActive = i === activeStep;
                    return (
                      <div
                        key={s.step}
                        className="absolute inset-0 flex flex-col justify-start pt-1 transition-all duration-500 ease-out"
                        style={{
                          opacity: isActive ? 1 : 0,
                          transform: isActive
                            ? "translateY(0)"
                            : i < activeStep
                            ? "translateY(-16px)"
                            : "translateY(16px)",
                          pointerEvents: isActive ? "auto" : "none",
                        }}
                      >
                        <div className="text-[10px] font-mono font-extrabold uppercase tracking-[0.25em] text-accent-brand mb-1.5 flex items-center gap-1.5">
                          <span className="size-1 rounded-full bg-accent-brand animate-pulse" />
                          STEP 0{s.step} — {s.label}
                        </div>
                        <h2 className="text-xl font-extrabold text-white leading-tight tracking-tight">
                          {s.title}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-300">
                          {s.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="absolute bottom-0 inset-x-0 flex items-center justify-center gap-2 text-[10px] text-white/40 font-mono py-2">
                  <span className="size-1 rounded-full bg-accent-brand animate-ping" />
                  <span className="tracking-widest uppercase">Scroll to navigate</span>
                </div>
              </div>
            </div>
          ) : (
            <>
              <canvas
                ref={canvasRef}
                width={FRAME_WIDTH}
                height={FRAME_HEIGHT}
                className="absolute inset-0 size-full object-cover"
                style={{ transform: "translateZ(0)", willChange: "transform" }}
              />

              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent w-3/5 pointer-events-none z-10" />
              <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-black/70 to-transparent pointer-events-none z-10" />
              <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-black/80 to-transparent pointer-events-none z-10" />

              <div className="absolute left-12 lg:left-16 xl:left-24 top-1/2 -translate-y-1/2 z-20 w-full max-w-lg lg:max-w-xl xl:max-w-2xl pr-6">
                <div className="flex flex-col gap-2 mb-8">
                  {STEPS.map((s, i) => {
                    const isActive = i === activeStep;
                    return (
                      <button
                        key={s.step}
                        type="button"
                        onClick={() => handleStepClick(i)}
                        className={`flex items-center gap-3 text-left transition-all duration-300 focus:outline-none ${
                          isActive
                            ? "text-accent-brand font-bold"
                            : "text-white/40 hover:text-white/80 font-medium text-xs"
                        }`}
                      >
                        <span
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            isActive
                              ? "w-6 bg-accent-brand shadow-[0_0_10px_rgba(40,194,194,0.8)]"
                              : "w-1.5 bg-white/30"
                          }`}
                        />
                        <span className="font-mono text-xs tracking-wider">
                          0{s.step}
                        </span>
                        <span
                          className={`text-xs tracking-wide transition-all duration-300 ${
                            isActive ? "opacity-100 font-bold text-accent-brand" : "opacity-60"
                          }`}
                        >
                          {s.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative min-h-[200px]">
                  {STEPS.map((s, i) => {
                    const isActive = i === activeStep;
                    return (
                      <div
                        key={s.step}
                        className="absolute inset-0 flex flex-col justify-start transition-all duration-500 ease-out"
                        style={{
                          opacity: isActive ? 1 : 0,
                          transform: isActive
                            ? "translateY(0)"
                            : i < activeStep
                            ? "translateY(-20px)"
                            : "translateY(20px)",
                          pointerEvents: isActive ? "auto" : "none",
                        }}
                      >
                        <div className="text-xs font-mono font-extrabold uppercase tracking-[0.25em] text-accent-brand mb-2 flex items-center gap-2">
                          <span className="size-1.5 rounded-full bg-accent-brand animate-pulse" />
                          STEP 0{s.step}
                        </div>
                        <h2 className="text-3xl lg:text-4xl xl:text-5xl font-extrabold text-white leading-[1.15] tracking-tight drop-shadow-md">
                          {s.title}
                        </h2>
                        <p className="mt-4 text-base lg:text-lg leading-relaxed text-slate-200 drop-shadow max-w-xl">
                          {s.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="absolute bottom-6 left-12 lg:left-16 xl:left-24 z-20 flex items-center gap-3 text-xs text-white/50 font-mono">
                <span className="size-1.5 rounded-full bg-accent-brand animate-ping" />
                <span className="tracking-widest uppercase text-[11px]">Scroll to navigate story</span>
                <span className="text-white/30">•</span>
                <span className="text-accent-brand font-semibold tabular-nums">0{activeStep + 1} / 07</span>
              </div>
            </>
          )}
        </div>
      </div>

      <CtaSection />
      <SafetyStrip />
    </>
  );
}

function CtaSection() {
  return (
    <>
      <section className="bg-primary-brand py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold text-surface-brand sm:text-3xl">
            Sometimes the safest answer is no
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-surface-brand/85 sm:text-lg">
            There are conditions that cannot be assessed safely online without an in-person examination, and treatments that may not be suitable for your specific medical history. If our doctor determines we cannot safely prescribe, we explain why in plain English and signpost you to local NHS or emergency care.
          </p>
        </div>
      </section>

      <section className="bg-surface-brand py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
            Ready to start?
          </p>
          <h2 className="mt-3 text-2xl font-extrabold text-ink-primary sm:text-3xl">
            Begin your medical consultation today
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
            Our doctor-led service is discreet, transparent, and regulated by the GPhC and HIW.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/treatments"
              className="inline-flex items-center justify-center rounded-full bg-primary-brand px-8 py-3.5 text-sm font-bold text-surface-brand shadow-lg shadow-primary-brand/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent-brand hover:text-ink-primary hover:shadow-xl"
            >
              Start Your Consultation
            </Link>
            <Link
              href="/treatments"
              className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-primary-brand/20 px-8 py-3.5 text-sm font-bold text-ink-primary transition-colors duration-200 hover:border-accent-brand hover:text-accent-brand"
            >
              Explore All Treatments
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
