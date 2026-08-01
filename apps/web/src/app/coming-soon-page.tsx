"use client";

import React, { useEffect, useRef, useState } from "react";
import "./coming-soon.css";
import { z } from "zod";

const emailSchema = z.string().email();

export default function ComingSoonPage() {
  const [email, setEmail] = useState("");
  const [theme, setTheme] = useState("navy");
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const playSynthChime = (freq = 520, duration = 0.08) => {
    if (!audioEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, ctx.currentTime + duration);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio play failed", e);
    }
  };

  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const toggleTheme = (newTheme: string) => {
    setTheme(newTheme);
    playSynthChime(440, 0.05);
    showToast(`Switched theme to ${newTheme.toUpperCase()} mode.`);
  };

  const toggleAudio = () => {
    setAudioEnabled((prev) => {
      const next = !prev;
      if (next) showToast("Sound Effects Enabled");
      else showToast("Sound Effects Muted");
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = emailSchema.safeParse(email);
    if (!result.success) {
      showToast("Please enter a valid email address.");
      return;
    }
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.success) {
        playSynthChime(659.25, 0.18);
        showToast(`Thank you! We will notify ${email} on launch day!`);
        setEmail("");
      } else {
        showToast(`${data.error}`);
      }
    } catch {
      showToast("Network error. Please try again later.");
    }
  };

  const [timeLeft, setTimeLeft] = useState({ days: 30, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const TARGET_KEY = "excelrx_launch_target_v6";
    let targetTime = parseInt(localStorage.getItem(TARGET_KEY) || "0", 10);
    if (!targetTime) {
      targetTime = Date.now() + 2592000000;
      localStorage.setItem(TARGET_KEY, targetTime.toString());
    }
    const interval = setInterval(() => {
      const now = Date.now();
      const diff = Math.max(0, targetTime - now);
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diff % (1000 * 60)) / 1000),
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const CIRCUMFERENCE = 326.72;
  const getStrokeDashoffset = (current: number, max: number) => {
    const progress = Math.max(0, Math.min(1, current / max));
    return CIRCUMFERENCE * (1 - progress);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let medicalItems: MedicalItem[] = [];
    const itemCount = Math.min(14, Math.floor(width / 72));
    const mouse = { x: null as number | null, y: null as number | null, radius: 160 };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      initMedicalItems();
    };
    const handleMouseMove = (e: MouseEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const handleMouseLeave = () => { mouse.x = null; mouse.y = null; };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);

    class MedicalItem {
      x: number; y: number; size: number; vx: number; vy: number; rotation: number; vRot: number; alpha: number; type: number;
      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.size = Math.random() * 18 + 14;
        this.vx = (Math.random() - 0.5) * 0.45;
        this.vy = (Math.random() - 0.5) * 0.45;
        this.rotation = Math.random() * Math.PI * 2;
        this.vRot = (Math.random() - 0.5) * 0.015;
        this.alpha = Math.random() * 0.4 + 0.25;
        this.type = Math.floor(Math.random() * 6);
      }
      update() {
        this.x += this.vx; this.y += this.vy; this.rotation += this.vRot;
        if (this.x < -30) this.x = width + 30; if (this.x > width + 30) this.x = -30;
        if (this.y < -30) this.y = height + 30; if (this.y > height + 30) this.y = -30;
        if (mouse.x && mouse.y) {
          const dx = mouse.x - this.x; const dy = mouse.y - this.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < mouse.radius) {
            const angle = Math.atan2(dy, dx);
            const force = (mouse.radius - dist) / mouse.radius;
            this.x -= Math.cos(angle) * force * 2;
            this.y -= Math.sin(angle) * force * 2;
          }
        }
      }
      draw() {
        if (!ctx) return;
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rotation); ctx.globalAlpha = this.alpha;
        const s = this.size;
        if (this.type === 0) {
          const w = s * 1.6, h = s * 0.8, r = h / 2;
          ctx.shadowColor = "#00f2fe"; ctx.shadowBlur = 10;
          ctx.fillStyle = "#00f2fe"; ctx.beginPath();
          ctx.arc(-w / 4, 0, r, Math.PI / 2, Math.PI * 1.5); ctx.rect(-w / 4, -r, w / 4, h); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.beginPath();
          ctx.arc(w / 4, 0, r, -Math.PI / 2, Math.PI / 2); ctx.rect(0, -r, w / 4, h); ctx.fill();
          ctx.strokeStyle = "#00c2cb"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.stroke();
        } else if (this.type === 1) {
          ctx.shadowColor = "#00f2fe"; ctx.shadowBlur = 8; ctx.strokeStyle = "#00f2fe";
          ctx.fillStyle = "rgba(255, 255, 255, 0.9)"; ctx.lineWidth = 1.5;
          const bw = s * 0.7, bh = s * 1.6;
          ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
          ctx.fillStyle = "rgba(0, 242, 254, 0.4)"; ctx.fillRect(-bw / 2 + 2, 0, bw - 4, bh / 2 - 2);
        } else if (this.type === 3) {
          ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 12;
          ctx.fillStyle = "rgba(255, 255, 255, 0.85)"; ctx.strokeStyle = "#00c2cb"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-s * 0.5, 0); ctx.lineTo(s * 0.5, 0); ctx.stroke();
        } else if (this.type === 5) {
          ctx.shadowColor = "#00f2fe"; ctx.shadowBlur = 10;
          const bw = s * 1.8, bh = s * 0.75, r = bh / 2;
          ctx.fillStyle = "rgba(230, 195, 165, 0.85)"; ctx.strokeStyle = "#00f2fe"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, r); ctx.fill(); ctx.stroke();
          const pw = s * 0.6; ctx.fillStyle = "#ffffff"; ctx.fillRect(-pw / 2, -bh / 2, pw, bh);
        }
        ctx.restore();
      }
    }

    function initMedicalItems() {
      medicalItems = [];
      for (let i = 0; i < itemCount; i++) medicalItems.push(new MedicalItem());
    }

    let animationId: number;
    function animateCanvas() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      for (let a = 0; a < medicalItems.length; a++) {
        for (let b = a + 1; b < medicalItems.length; b++) {
          const dA = medicalItems[a]!, dB = medicalItems[b]!;
          const dx = dA.x - dB.x, dy = dA.y - dB.y, dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.save(); ctx.globalAlpha = (1 - dist / 120) * 0.08;
            ctx.strokeStyle = "#00f2fe"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(dA.x, dA.y); ctx.lineTo(dB.x, dB.y); ctx.stroke();
            ctx.restore();
          }
        }
      }
      medicalItems.forEach((item) => { item.update(); item.draw(); });
      animationId = requestAnimationFrame(animateCanvas);
    }

    initMedicalItems();
    animateCanvas();

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <div className="coming-soon-root" style={{ background: "var(--bg-primary)", color: "var(--text-main)" }}>
      <canvas id="bg-canvas" ref={canvasRef} />
      <div className="glow-orb orb-1" />
      <div className="glow-orb orb-2" />
      <div className="glow-orb orb-3" />
      <div className="app-wrapper">
        <header className="header navbar">
          <div className="brand-logo">
            <svg className="logo-svg" viewBox="0 0 426 424.29" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#00F2FE" />
                  <stop offset="100%" stopColor="#00C2CB" />
                </linearGradient>
              </defs>
              <g>
                <path d="M366.56,135.89c61.31-4.3,68.11,76.6,51.92,119.13-19.52,51.28-69.25,37.89-107.55,16.99-24.3-13.26-66.22-43.06-49.69-75.16,15.36-29.83,72.73-58.68,105.33-60.97" fill="url(#cyan-grad)" />
                <path d="M48.38,135.89c31.37-2.41,73.71,18.76,97.19,38.73,23.97,20.39,32.9,40.83,9.62,66.77-23.53,26.22-80.12,56.93-115.78,47.25C13.31,281.55,2.52,248.18.46,224.14c-2.84-33.16,6.89-85.1,47.92-88.25" fill="url(#cyan-grad)" />
                <path d="M275.71,403.59c-28.06,28.04-102.03,28.01-128.15-2.7-21.72-25.53-2.97-72.19,11.7-97.4,10.38-17.84,32.36-49.36,55.72-47.71,26.04,1.84,52.16,45.63,61.53,67.23,10.54,24.28,20.47,59.33-.79,80.58" fill="url(#cyan-grad)" />
                <path d="M209.43.15l6.44-.15c25.53.97,61.38,10.27,70.16,37.65,10.18,31.75-16.38,84.24-36.8,108.36-20.73,24.49-41.07,32.04-66.13,7.23-23.55-23.31-51.94-79.14-43.99-112.55C146.06,11.49,183.08.88,209.43.15" fill="url(#cyan-grad)" />
              </g>
            </svg>
            <div className="brand-text">
              <span className="brand-name"><span className="excel">Excel</span><span className="rx">Rx</span></span>
              <span className="brand-sub">PHARMACY</span>
            </div>
          </div>
          <div className="nav-controls">
            <div className="badge status-badge">
              <span className="pulse-dot" />
              <span>Grand Opening T-Minus 30 Days</span>
            </div>
            <button className="icon-btn" title="Toggle Sound Effects" onClick={toggleAudio}>
              <svg className="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {audioEnabled ? (
                  <>
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </>
                ) : (
                  <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="2" />
                )}
              </svg>
            </button>
            <div className="theme-switcher">
              <button className={`theme-btn ${theme === "navy" ? "active" : ""}`} onClick={() => toggleTheme("navy")}>Navy</button>
              <button className={`theme-btn ${theme === "light" ? "active" : ""}`} onClick={() => toggleTheme("light")}>Light</button>
            </div>
          </div>
        </header>

        <main className="main-content">
          <section className="hero-section">
            <h1 className="hero-title">
              The Next Generation of <br />
              <span className="gradient-text">Pharmaceutical Excellence</span>
            </h1>
            <div className="countdown-container">
              <div className="timer-grid">
                {[
                  { value: timeLeft.days, max: 30 },
                  { value: timeLeft.hours, max: 24 },
                  { value: timeLeft.minutes, max: 60 },
                  { value: timeLeft.seconds, max: 60 },
                ].map((t, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <div className="timer-colon">:</div>}
                    <div className="time-block">
                      <div className="svg-ring-wrapper">
                        <svg className="ring-svg" viewBox="0 0 120 120">
                          <circle className="ring-bg" cx="60" cy="60" r="52" />
                          <circle className="ring-progress" cx="60" cy="60" r="52" style={{ strokeDashoffset: getStrokeDashoffset(t.value, t.max) }} />
                        </svg>
                        <div className="ring-content">
                          <span className={`number ${i === 3 ? "pulse-num" : ""}`}>
                            {String(t.value).padStart(2, "0")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <form className="quick-notify-form" onSubmit={handleSubmit}>
              <input
                type="email"
                placeholder="Get notified on launch day (enter email)..."
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit" className="quick-submit-btn">Notify Me</button>
            </form>
          </section>
        </main>

        <footer className="compact-footer">
          <span>&copy; 2026 ExcelRx Pharmacy Ltd. All Rights Reserved.</span>
          <div className="footer-tags">
            <span>GPhC Compliant</span>
            <span>MHRA Registered</span>
          </div>
        </footer>
      </div>
      {toastMessage && (
        <div className={`toast-container`}>
          <div className={`toast ${!toastVisible ? "toast-hidden" : ""}`}>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
