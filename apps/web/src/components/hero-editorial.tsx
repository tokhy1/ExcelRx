"use client";

import { useState } from "react";
import Link from "next/link";

export function HeroEditorial() {
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5; // -0.5 to 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5; // -0.5 to 0.5
    setMouseOffset({ x, y });
  };

  return (
    <section
      onMouseMove={handleMouseMove}
      className="relative w-full overflow-hidden bg-surface-brand select-none"
    >
      {/* Pharmaceutical Glowing Auras */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * 25}px, ${mouseOffset.y * 25}px, 0)`,
        }}
        className="absolute top-[-8%] left-[10%] w-[550px] h-[550px] bg-gradient-to-br from-[#28c2c2]/14 via-[#40d6a9]/10 to-transparent rounded-full blur-[120px] pointer-events-none animate-aura-pulse transition-transform duration-700 ease-out"
      />
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * -35}px, ${mouseOffset.y * -35}px, 0)`,
        }}
        className="absolute bottom-[-10%] right-[5%] w-[600px] h-[600px] bg-gradient-to-tl from-[#002a54]/15 via-[#28c2c2]/12 to-transparent rounded-full blur-[130px] pointer-events-none animate-aura-pulse-delayed transition-transform duration-700 ease-out"
      />
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * 18}px, ${mouseOffset.y * 18}px, 0)`,
        }}
        className="absolute top-[35%] right-[28%] w-[420px] h-[420px] bg-[#40d6a9]/10 rounded-full blur-[100px] pointer-events-none animate-aura-pulse transition-transform duration-700 ease-out"
      />

      {/* Floating Interactive Medicine Elements in Section Background */}
      {/* 1. Large Two-Tone Glowing Capsule - Top Left (Interacts with Step 1) */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * -55}px, ${mouseOffset.y * -55}px, 0)`,
        }}
        className="absolute top-[8%] left-[3%] z-0 animate-float-drift animate-journey-node-1 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-12 transition-all duration-300 drop-shadow-[0_4px_14px_rgba(40,194,194,0.22)]">
          <svg width="68" height="34" viewBox="0 0 68 34" fill="none" className="rotate-[-22deg]">
            <rect x="2" y="2" width="64" height="30" rx="15" stroke="#28c2c2" strokeWidth="2" fill="rgba(40,194,194,0.12)" />
            <line x1="34" y1="2" x2="34" y2="32" stroke="#28c2c2" strokeWidth="2" strokeDasharray="3 2" />
            <rect x="3" y="3" width="31" height="28" rx="14" fill="#28c2c2" fillOpacity="0.4" />
            <rect x="8" y="7" width="18" height="4" rx="2" fill="#ffffff" fillOpacity="0.85" />
            <rect x="38" y="7" width="18" height="4" rx="2" fill="#ffffff" fillOpacity="0.5" />
          </svg>
        </div>
      </div>

      {/* 2. Round Scored Tablet - Top Center */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * 35}px, ${mouseOffset.y * 35}px, 0)`,
        }}
        className="absolute top-[6%] left-[44%] z-0 animate-float-bob animate-journey-node-3 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-45 transition-all duration-300 drop-shadow-[0_4px_12px_rgba(40,194,194,0.20)]">
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none" className="rotate-[28deg]">
            <circle cx="22" cy="22" r="20" stroke="#28c2c2" strokeWidth="2" fill="rgba(40,194,194,0.14)" />
            <circle cx="22" cy="22" r="16" stroke="#40d6a9" strokeWidth="1.2" strokeDasharray="4 2" opacity="0.7" />
            <line x1="8" y1="22" x2="36" y2="22" stroke="#28c2c2" strokeWidth="2" strokeLinecap="round" />
            <path d="M12 14 C16 9, 28 9, 32 14" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
          </svg>
        </div>
      </div>

      {/* 3. Mint Two-Tone Capsule - Top Right (Above Card Frame) */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * -40}px, ${mouseOffset.y * -40}px, 0)`,
        }}
        className="absolute top-[10%] right-[7%] z-0 animate-float-sway animate-journey-node-3 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-[-20deg] transition-all duration-300 drop-shadow-[0_4px_14px_rgba(64,214,169,0.22)]">
          <svg width="56" height="28" viewBox="0 0 56 28" fill="none" className="rotate-[16deg]">
            <rect x="2" y="2" width="52" height="24" rx="12" stroke="#40d6a9" strokeWidth="2" fill="rgba(64,214,169,0.12)" />
            <line x1="28" y1="2" x2="28" y2="26" stroke="#40d6a9" strokeWidth="1.5" strokeDasharray="3 2" />
            <rect x="28" y="3" width="25" height="22" rx="11" fill="#40d6a9" fillOpacity="0.4" />
            <rect x="7" y="6" width="14" height="3.5" rx="1.5" fill="#ffffff" opacity="0.8" />
          </svg>
        </div>
      </div>

      {/* 4. Glowing Medical Cross - Far Right Top */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * 45}px, ${mouseOffset.y * 45}px, 0)`,
        }}
        className="absolute top-[26%] right-[2%] z-0 animate-float-slow animate-journey-node-4 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-12 transition-all duration-300 drop-shadow-[0_4px_14px_rgba(64,214,169,0.22)]">
          <svg width="42" height="42" viewBox="0 0 42 42" fill="none" className="rotate-[15deg]">
            <rect x="16" y="5" width="10" height="32" rx="4" fill="#40d6a9" fillOpacity="0.4" stroke="#40d6a9" strokeWidth="1.8" />
            <rect x="5" y="16" width="32" height="10" rx="4" fill="#40d6a9" fillOpacity="0.4" stroke="#40d6a9" strokeWidth="1.8" />
            <circle cx="21" cy="21" r="3" fill="#ffffff" opacity="0.9" />
          </svg>
        </div>
      </div>

      {/* 5. Translucent Clear Gel Capsule - Mid Left (Behind Text) */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * -30}px, ${mouseOffset.y * -30}px, 0)`,
        }}
        className="absolute top-[38%] left-[1.5%] z-0 animate-float-reverse animate-journey-node-1 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-[-18deg] transition-all duration-300 drop-shadow-[0_4px_12px_rgba(40,194,194,0.18)]">
          <svg width="50" height="26" viewBox="0 0 50 26" fill="none" className="rotate-[-32deg]">
            <rect x="1.5" y="1.5" width="47" height="23" rx="11.5" stroke="#28c2c2" strokeWidth="1.5" fill="rgba(40,194,194,0.10)" />
            <circle cx="16" cy="13" r="3" fill="#28c2c2" fillOpacity="0.45" />
            <circle cx="25" cy="11" r="2.5" fill="#40d6a9" fillOpacity="0.45" />
            <circle cx="33" cy="14" r="3" fill="#28c2c2" fillOpacity="0.45" />
            <rect x="6" y="5" width="14" height="3" rx="1.5" fill="#ffffff" opacity="0.75" />
          </svg>
        </div>
      </div>

      {/* 6. Beveled Scored Tablet - Bottom Left (Near Trust Badges) */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * 40}px, ${mouseOffset.y * 40}px, 0)`,
        }}
        className="absolute bottom-[13%] left-[4.5%] z-0 animate-float-drift animate-journey-node-2 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-[-30deg] transition-all duration-300 drop-shadow-[0_4px_14px_rgba(64,214,169,0.20)]">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" className="rotate-[-30deg]">
            <circle cx="24" cy="24" r="21" stroke="#40d6a9" strokeWidth="2" fill="rgba(64,214,169,0.12)" />
            <line x1="10" y1="24" x2="38" y2="24" stroke="#40d6a9" strokeWidth="2" strokeLinecap="round" />
            <rect x="22" y="9" width="4" height="4" rx="1" fill="#40d6a9" opacity="0.8" />
            <rect x="22" y="35" width="4" height="4" rx="1" fill="#40d6a9" opacity="0.8" />
          </svg>
        </div>
      </div>

      {/* 7. Clinical Mint Cross - Bottom Center */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * -25}px, ${mouseOffset.y * -25}px, 0)`,
        }}
        className="absolute bottom-[5%] left-[34%] z-0 animate-float-sway animate-journey-node-2 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-45 transition-all duration-300 drop-shadow-[0_4px_12px_rgba(40,194,194,0.18)]">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="rotate-[8deg]">
            <rect x="12" y="4" width="8" height="24" rx="3" fill="#28c2c2" fillOpacity="0.35" stroke="#28c2c2" strokeWidth="1.5" />
            <rect x="4" y="12" width="24" height="8" rx="3" fill="#28c2c2" fillOpacity="0.35" stroke="#28c2c2" strokeWidth="1.5" />
          </svg>
        </div>
      </div>

      {/* 8. Mint Gel Capsule - Bottom Center/Right (Interacts with Step 4) */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * 35}px, ${mouseOffset.y * 35}px, 0)`,
        }}
        className="absolute bottom-[7%] right-[31%] z-0 animate-float-bob animate-journey-node-4 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-[-15deg] transition-all duration-300 drop-shadow-[0_4px_14px_rgba(64,214,169,0.22)]">
          <svg width="60" height="30" viewBox="0 0 60 30" fill="none" className="rotate-[20deg]">
            <rect x="2" y="2" width="56" height="26" rx="13" stroke="#40d6a9" strokeWidth="2" fill="rgba(64,214,169,0.12)" />
            <line x1="30" y1="2" x2="30" y2="28" stroke="#40d6a9" strokeWidth="1.8" strokeDasharray="3 2" />
            <rect x="30" y="3" width="27" height="24" rx="12" fill="#40d6a9" fillOpacity="0.4" />
            <rect x="8" y="7" width="16" height="4" rx="2" fill="#ffffff" opacity="0.8" />
          </svg>
        </div>
      </div>

      {/* 9. Scored Cyan Pill - Bottom Right (Below Card Frame) */}
      <div
        style={{
          transform: `translate3d(${mouseOffset.x * -45}px, ${mouseOffset.y * -45}px, 0)`,
        }}
        className="absolute bottom-[10%] right-[3.5%] z-0 animate-float-reverse animate-journey-node-4 transition-transform duration-500 ease-out group cursor-pointer"
      >
        <div className="relative hover:scale-130 hover:rotate-30 transition-all duration-300 drop-shadow-[0_4px_12px_rgba(40,194,194,0.20)]">
          <svg width="42" height="42" viewBox="0 0 42 42" fill="none" className="rotate-[25deg]">
            <circle cx="21" cy="21" r="19" stroke="#28c2c2" strokeWidth="2" fill="rgba(40,194,194,0.12)" />
            <line x1="8" y1="21" x2="34" y2="21" stroke="#28c2c2" strokeWidth="2" strokeLinecap="round" />
            <path d="M12 14 C15 10, 26 10, 29 14" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
          </svg>
        </div>
      </div>

      <div className="relative min-h-screen px-6 pt-28 sm:px-8 sm:pt-32 md:pt-36 lg:px-12 lg:pt-40 z-10">
        <div className="mx-auto max-w-7xl grid grid-cols-1 gap-12 items-center lg:grid-cols-2">
          {/* Hero Text */}
          <div className="flex flex-col space-y-6 max-w-2xl animate-slide-up">
            {/* Headline */}
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-ink-primary sm:text-5xl lg:text-6xl">
              Healthcare, <span className="text-accent-brand">at your finger tips</span>.
            </h1>

            {/* Subtext */}
            <p className="text-lg leading-relaxed text-ink-secondary sm:text-xl">
              A seamless journey from your first consultation to door-step delivery, but it doesn't end there.
            </p>

            {/* Buttons */}
            <div className="flex flex-col gap-4 pt-4 sm:flex-row sm:gap-4">
              <Link
                href="/treatments"
                className="inline-flex items-center justify-center rounded-lg bg-primary-brand px-8 py-3 text-sm font-semibold text-surface-brand shadow-lg shadow-primary-brand/15 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary-brand/20"
              >
                Start Your Journey
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-accent-brand px-8 py-3 text-sm font-semibold text-accent-brand transition-colors duration-200 hover:bg-accent-brand/5"
              >
                Learn More
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </Link>
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-wrap items-center gap-6 pt-8 border-t border-ink-muted/20">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-accent-soft" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span className="text-sm font-medium text-ink-secondary">GPhC Registered</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-accent-soft" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                </svg>
                <span className="text-sm font-medium text-ink-secondary">Discreet Delivery</span>
              </div>
            </div>
          </div>

          {/* Hero Visual - Simple 2D Icons in Decorative Frame */}
          <div className="relative w-full h-[400px] sm:h-[500px] lg:h-[550px] flex items-center justify-center">
            {/* Soft Ambient Card Outer Glow Aura */}
            <div
              style={{
                transform: `translate3d(${mouseOffset.x * 12}px, ${mouseOffset.y * 12}px, 0)`,
              }}
              className="absolute inset-0 bg-gradient-to-r from-accent-brand/10 via-accent-soft/08 to-primary-brand/06 rounded-2xl blur-xl opacity-40 scale-102 pointer-events-none animate-aura-pulse transition-transform duration-700 ease-out"
            />

            {/* Decorative Frame */}
            <div
              style={{
                transform: `perspective(1000px) rotateX(${mouseOffset.y * -3}deg) rotateY(${mouseOffset.x * 3}deg) scale3d(0.98, 0.98, 1)`,
              }}
              className="absolute inset-0 bg-surface-light rounded-xl border border-ink-muted/15 shadow-[0_8px_32px_rgba(0,22,48,0.06)] transition-transform duration-500 ease-out hover:scale-100 overflow-hidden"
            >
              {/* Soft Internal Card Tint */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(40,194,194,0.04)_0%,transparent_70%)] pointer-events-none" />

              <div className="absolute inset-0 p-6 sm:p-8">
                {/* Icons + Connectors Container */}
                <div className="w-full h-full relative">
                  {/* Unified Connected Stroke Network */}
                  <svg
                    viewBox="0 0 100 100"
                    fill="none"
                    className="absolute inset-0 w-full h-full pointer-events-none z-10"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M 18.5 42 C 24 42, 26 52, 31 52"
                      stroke="#28c2c2"
                      strokeWidth="2.5"
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      className="animate-journey-stroke-1"
                    />
                    <path
                      d="M 44.5 52 C 49.5 52, 51.5 42, 57 42"
                      stroke="#28c2c2"
                      strokeWidth="2.5"
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      className="animate-journey-stroke-2"
                    />
                    <path
                      d="M 70.5 42 C 75.5 42, 77.5 52, 82 52"
                      stroke="#28c2c2"
                      strokeWidth="2.5"
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      className="animate-journey-stroke-3"
                    />
                  </svg>

                  {/* Icon 1: Consult Online - STEP 1 */}
                  <div className="absolute left-[12%] top-[42%] -translate-x-1/2 -translate-y-1/2 z-20">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-surface-brand border border-ink-muted/10 flex items-center justify-center relative transition-all duration-300 animate-journey-node-1">
                        <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-12 sm:h-12" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="16" y="8" width="32" height="48" rx="5" fill="#002a54" />
                          <rect x="18" y="12" width="28" height="40" rx="3" fill="#ffffff" />
                          <rect x="18" y="12" width="28" height="8" rx="2" fill="#28c2c2" />
                          <circle cx="23" cy="16" r="1.5" fill="#ffffff" />
                          <rect x="27" y="15" width="12" height="2" rx="1" fill="#ffffff" opacity="0.9" />
                          <circle cx="32" cy="27" r="4.5" fill="#002a54" />
                          <path d="M24 37 C24 33, 40 33, 40 37 Z" fill="#002a54" />
                          <circle cx="23" cy="42" r="2" fill="#40d6a9" />
                          <rect x="27" y="41" width="15" height="2" rx="1" fill="#002a54" opacity="0.35" />
                          <circle cx="23" cy="47" r="2" fill="#40d6a9" />
                          <rect x="27" y="46" width="11" height="2" rx="1" fill="#002a54" opacity="0.35" />
                          <rect x="28" y="53.5" width="8" height="1.5" rx="0.75" fill="#ffffff" opacity="0.7" />
                        </svg>
                      </div>
                      <span className="text-[10px] sm:text-xs font-semibold text-ink-secondary text-center leading-tight whitespace-nowrap">
                        Consult<br />Online
                      </span>
                    </div>
                  </div>

                  {/* Icon 2: Doctor Reviews - STEP 2 */}
                  <div className="absolute left-[37.5%] top-[52%] -translate-x-1/2 -translate-y-1/2 z-20">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-surface-brand border border-ink-muted/10 flex items-center justify-center relative transition-all duration-300 animate-journey-node-2">
                        <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-12 sm:h-12" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="13" y="10" width="38" height="46" rx="4" fill="#002a54" />
                          <rect x="24" y="6" width="16" height="6" rx="2" fill="#28c2c2" />
                          <circle cx="32" cy="9" r="1.5" fill="#ffffff" />
                          <rect x="17" y="14" width="30" height="38" rx="2" fill="#ffffff" />
                          <rect x="21" y="18" width="10" height="2" rx="1" fill="#002a54" opacity="0.4" />
                          <rect x="21" y="22" width="16" height="2" rx="1" fill="#002a54" opacity="0.25" />
                          <rect x="37" y="17" width="7" height="7" rx="2" fill="#40d6a9" />
                          <path d="M39 20.5 L40.5 22 L43 19.5" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M21 28 C21 42, 43 42, 43 28" stroke="#002a54" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                          <path d="M32 38 L32 44" stroke="#002a54" strokeWidth="2.5" strokeLinecap="round" />
                          <circle cx="32" cy="45" r="5" fill="#28c2c2" />
                          <circle cx="32" cy="45" r="2.5" fill="#ffffff" />
                          <circle cx="21" cy="27" r="2" fill="#28c2c2" />
                          <circle cx="43" cy="27" r="2" fill="#28c2c2" />
                        </svg>
                      </div>
                      <span className="text-[10px] sm:text-xs font-semibold text-ink-secondary text-center leading-tight whitespace-nowrap">
                        Doctor<br />Reviews
                      </span>
                    </div>
                  </div>

                  {/* Icon 3: Pharmacy Dispenses - STEP 3 */}
                  <div className="absolute left-[63.5%] top-[42%] -translate-x-1/2 -translate-y-1/2 z-20">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-surface-brand border border-ink-muted/10 flex items-center justify-center relative transition-all duration-300 animate-journey-node-3">
                        <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-12 sm:h-12" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="12" y="18" width="22" height="34" rx="4" fill="#002a54" />
                          <rect x="15" y="11" width="16" height="7" rx="2" fill="#28c2c2" />
                          <rect x="17" y="9" width="12" height="2" rx="1" fill="#28c2c2" opacity="0.7" />
                          <rect x="14" y="24" width="18" height="22" rx="2" fill="#ffffff" />
                          <rect x="21" y="29" width="4" height="12" rx="1" fill="#40d6a9" />
                          <rect x="17" y="33" width="12" height="4" rx="1" fill="#40d6a9" />
                          <rect x="17" y="42" width="12" height="1.5" rx="0.5" fill="#002a54" opacity="0.3" />
                          <g transform="translate(36, 20) rotate(25)">
                            <rect x="0" y="0" width="12" height="13" rx="6" fill="#28c2c2" />
                            <rect x="0" y="13" width="12" height="13" rx="6" fill="#40d6a9" />
                            <line x1="0" y1="13" x2="12" y2="13" stroke="#ffffff" strokeWidth="1.5" />
                            <circle cx="6" cy="7" r="1.5" fill="#ffffff" opacity="0.8" />
                          </g>
                          <circle cx="51" cy="14" r="2" fill="#28c2c2" />
                          <circle cx="48" cy="48" r="2.5" fill="#40d6a9" />
                        </svg>
                      </div>
                      <span className="text-[10px] sm:text-xs font-semibold text-ink-secondary text-center leading-tight whitespace-nowrap">
                        Pharmacy<br />Dispenses
                      </span>
                    </div>
                  </div>

                  {/* Icon 4: Delivery - STEP 4 */}
                  <div className="absolute left-[88%] top-[52%] -translate-x-1/2 -translate-y-1/2 z-20">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-surface-brand border border-ink-muted/10 flex items-center justify-center relative transition-all duration-300 animate-journey-node-4">
                        <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-12 sm:h-12" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M8 50 L56 50" stroke="#40d6a9" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" opacity="0.6" />
                          <rect x="10" y="16" width="30" height="26" rx="3" fill="#28c2c2" />
                          <rect x="10" y="16" width="30" height="7" rx="2" fill="#40d6a9" />
                          <circle cx="25" cy="30" r="7" fill="#ffffff" opacity="0.95" />
                          <rect x="23.5" y="25" width="3" height="10" rx="0.5" fill="#002a54" />
                          <rect x="20" y="28.5" width="10" height="3" rx="0.5" fill="#002a54" />
                          <path d="M40 22 L49 22 C52 22, 54.5 24.5, 55.5 27.5 L57.5 34 L57.5 42 L40 42 Z" fill="#002a54" />
                          <path d="M42 25 L48.5 25 C50.5 25, 52 26.5, 53 29 L54.5 33 L42 33 Z" fill="#ffffff" opacity="0.9" />
                          <rect x="55.5" y="36" width="3" height="3" rx="1" fill="#40d6a9" />
                          <rect x="40.5" y="30" width="3" height="2" rx="0.5" fill="#28c2c2" />
                          <circle cx="19" cy="44" r="6" fill="#002a54" />
                          <circle cx="19" cy="44" r="3.5" fill="#ffffff" />
                          <circle cx="19" cy="44" r="1.5" fill="#28c2c2" />
                          <circle cx="49" cy="44" r="6" fill="#002a54" />
                          <circle cx="49" cy="44" r="3.5" fill="#ffffff" />
                          <circle cx="49" cy="44" r="1.5" fill="#28c2c2" />
                        </svg>
                      </div>
                      <span className="text-[10px] sm:text-xs font-semibold text-ink-secondary text-center leading-tight whitespace-nowrap">
                        Delivered<br />to You
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating UI Card - Rx Verified */}
            <div className="absolute top-4 left-0 sm:top-8 sm:left-0 bg-surface-light rounded-lg border border-ink-muted/10 p-3 sm:p-4 shadow-[0_8px_24px_rgba(0,22,48,0.06)] flex items-center gap-2 sm:gap-3 animate-float z-10">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-accent-brand/10 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-accent-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <div className="text-xs sm:text-sm font-semibold text-ink-primary">Rx Verified</div>
                <div className="text-[9px] sm:text-[10px] text-ink-secondary">Processing...</div>
              </div>
            </div>

            {/* Floating UI Card - Delivery */}
            <div className="absolute bottom-4 right-0 sm:bottom-8 sm:right-0 bg-surface-light rounded-lg border border-ink-muted/10 p-3 sm:p-4 shadow-[0_8px_24px_rgba(0,22,48,0.06)] flex items-center gap-2 sm:gap-3 animate-float-delayed z-10">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-accent-soft/20 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-accent-soft" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                </svg>
              </div>
              <div>
                <div className="text-xs sm:text-sm font-semibold text-ink-primary">Out for Delivery</div>
                <div className="text-[9px] sm:text-[10px] text-ink-secondary">Arriving Today</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroEditorial;
