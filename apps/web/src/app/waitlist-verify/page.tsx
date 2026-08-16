"use client";

import React, { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import "../coming-soon.css";

const isDev = process.env.NODE_ENV === "development";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

type VerifyStatus = "loading" | "success" | "error";

function WaitlistVerifyForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const email = params.get("email") || "";

  const [status, setStatus] = useState<VerifyStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [resendEmail, setResendEmail] = useState(email);
  const [resending, setResending] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = (e: MediaQueryList | MediaQueryListEvent) => {
      document.documentElement.setAttribute("data-theme", e.matches ? "navy" : "light");
    };
    applyTheme(prefersDark);
    prefersDark.addEventListener('change', applyTheme);
    return () => prefersDark.removeEventListener('change', applyTheme);
  }, []);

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

  const toggleAudio = () => {
    setAudioEnabled((prev) => {
      const next = !prev;
      if (next) showToast("Sound Effects Enabled");
      else showToast("Sound Effects Muted");
      return next;
    });
  };

  useEffect(() => {
    if (!token || !email) {
      setStatus("error");
      setErrorMessage("Invalid verification link. Please check your email for the correct link.");
      return;
    }

    fetch(`${API_URL}/waitlist/verify?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`, {
      method: "GET",
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (data.success) {
          setStatus("success");
          playSynthChime(659.25, 0.18);
        } else {
          setStatus("error");
          setErrorMessage(data.message || "Verification failed. The link may have expired or is invalid.");
        }
      })
      .catch(() => {
        setStatus("error");
        setErrorMessage("Network error. Please check your internet connection and try again.");
      });
  }, [token, email]);

  const handleResendVerification = async () => {
    if (!resendEmail) {
      showToast("Please enter your email address.");
      return;
    }
    setResending(true);
    try {
      const res = await fetch(`${API_URL}/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resendEmail }),
      });
      const data = await res.json();
      if (data.success) {
        playSynthChime(520, 0.1);
        showToast(`A new verification email has been sent to ${resendEmail}`);
      } else {
        showToast(data.error || "Failed to resend. Please try again.");
      }
    } catch {
      showToast("Network error. Please try again later.");
    } finally {
      setResending(false);
    }
  };

  const CIRCUMFERENCE = 326.72;
  const canvas = canvasRef.current;

  useEffect(() => {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const mouse = { x: null as number | null, y: null as number | null, radius: 160 };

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

    const medicalItems: MedicalItem[] = [];
    const itemCount = Math.min(14, Math.floor(width / 72));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      medicalItems.length = 0;
      for (let i = 0; i < itemCount; i++) medicalItems.push(new MedicalItem());
    };
    const handleMouseMove = (e: MouseEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const handleMouseLeave = () => { mouse.x = null; mouse.y = null; };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);

    for (let i = 0; i < itemCount; i++) medicalItems.push(new MedicalItem());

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

    animateCanvas();

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(animationId);
    };
  }, [canvas]);

  return (
    <div className="coming-soon-root" style={{ background: "var(--bg-primary)", color: "var(--text-main)" }}>
      <canvas id="bg-canvas" ref={canvasRef} />
      <div className="glow-orb orb-1" />
      <div className="glow-orb orb-2" />
      <div className="glow-orb orb-3" />
      <div className="app-wrapper">
        <header className="header navbar">
          <div className="brand-logo">
            <svg className="logo-svg" style={{ height: '42px', width: 'auto' }} viewBox="430 375 450 145" xmlns="http://www.w3.org/2000/svg">
              <g>
                <g>
                  <g>
                    <polygon fill="var(--logo-text-fill)" points="576.3 404.19 615.69 404.19 615.69 413.7 586.64 413.7 586.64 426.86 610.56 426.86 610.56 436.38 586.64 436.38 586.64 452.68 615.69 452.68 615.69 462.2 576.3 462.12 576.3 404.19"/>
                    <polygon fill="var(--logo-text-fill)" points="619.26 420.74 630.68 420.74 638.79 432.99 646.9 420.74 658.32 420.74 644.67 441.43 658.32 462.12 646.9 462.12 638.79 449.87 630.68 462.12 619.26 462.12 632.91 441.43 619.26 420.74"/>
                    <path fill="var(--logo-text-fill)" d="M668.96,441.51c0,3.86,1.03,6.87,3.1,9.02,2.07,2.15,4.84,3.23,8.32,3.23,2.54,0,4.7-.58,6.5-1.74,1.79-1.16,3.13-2.79,4.01-4.88h10.34c-1.1,4.86-3.48,8.69-7.12,11.5-3.64,2.81-8.19,4.22-13.65,4.22-3.2,0-6.12-.51-8.77-1.53-2.65-1.02-4.91-2.47-6.79-4.34-1.88-1.88-3.32-4.14-4.34-6.79-1.02-2.65-1.53-5.57-1.53-8.77s.51-6.11,1.53-8.73c1.02-2.62,2.47-4.86,4.34-6.7,1.88-1.85,4.14-3.28,6.79-4.3,2.65-1.02,5.57-1.53,8.77-1.53,5.41,0,9.93,1.39,13.57,4.18,3.64,2.79,6.01,6.55,7.12,11.3h-10.35c-.88-2.04-2.22-3.61-4.01-4.72-1.79-1.1-3.93-1.65-6.41-1.65-3.48,0-6.25,1.08-8.32,3.23-2.07,2.15-3.1,5.16-3.1,9.02"/>
                    <path fill="var(--logo-text-fill)" d="M726.06,453.76c4.19,0,7.31-1.49,9.35-4.47h10.84c-1.38,4.19-3.82,7.5-7.33,9.93-3.5,2.43-7.77,3.64-12.79,3.64-3.2,0-6.12-.51-8.77-1.53-2.65-1.02-4.91-2.47-6.79-4.34-1.88-1.88-3.33-4.14-4.35-6.79-1.02-2.65-1.53-5.57-1.53-8.77s.51-6.11,1.53-8.73c1.02-2.62,2.47-4.86,4.35-6.7,1.88-1.85,4.14-3.28,6.79-4.3,2.65-1.02,5.57-1.53,8.77-1.53s6.11.51,8.73,1.53c2.62,1.02,4.87,2.46,6.74,4.3,1.88,1.85,3.32,4.08,4.34,6.7,1.02,2.62,1.53,5.53,1.53,8.73,0,.61-.02,1.17-.04,1.7-.03.53-.07,1.06-.12,1.61h-32.36c.55,2.87,1.79,5.09,3.72,6.66,1.93,1.57,4.39,2.36,7.37,2.36M736.49,435.64c-.88-2.04-2.22-3.61-4.01-4.72-1.79-1.1-3.93-1.65-6.41-1.65s-4.61.55-6.37,1.65c-1.76,1.1-3.09,2.68-3.97,4.72h20.77Z"/>
                    <rect fill="var(--logo-text-fill)" x="752.85" y="404.19" width="9.93" height="57.93"/>
                    <path fill="var(--logo-icon-fill)" d="M776.21,404.19h26.9c3.09,0,5.89.5,8.4,1.49,2.51.99,4.65,2.4,6.41,4.22,1.77,1.82,3.15,4.01,4.14,6.58s1.49,5.42,1.49,8.57c0,4.52-1.02,8.43-3.06,11.71-2.04,3.28-4.88,5.67-8.52,7.16l11.92,18.21h-12.25l-10.84-16.55h-14.24v16.55h-10.35v-57.93ZM802.12,436.05c3.36,0,6.05-1.01,8.07-3.02,2.01-2.01,3.02-4.76,3.02-8.23s-1.01-6.05-3.02-8.07-4.7-3.02-8.07-3.02h-15.56v22.35h15.56Z"/>
                    <polygon fill="var(--logo-icon-fill)" points="827.4 420.74 838.82 420.74 846.93 432.99 855.04 420.74 866.46 420.74 852.81 441.43 866.46 462.12 855.04 462.12 846.93 449.87 838.82 462.12 827.4 462.12 841.06 441.43 827.4 420.74"/>
                  </g>
                  <g opacity=".5">
                    <path fill="var(--logo-text-fill)" d="M589.92,487.07c-.48.91-1.26,1.65-2.32,2.21-1.06.57-2.42.86-4.09.86h-3.65v8.17h-3.3v-20.14h6.95c1.55,0,2.86.27,3.93.8,1.07.53,1.87,1.25,2.41,2.16.53.91.8,1.92.8,3.04,0,1.02-.24,1.99-.72,2.9M586.32,486.59c.62-.57.93-1.38.93-2.42,0-2.2-1.25-3.3-3.74-3.3h-3.65v6.58h3.65c1.26,0,2.19-.28,2.81-.85"/>
                    <path fill="var(--logo-text-fill)" d="M610.46,482.86c.96.52,1.71,1.3,2.26,2.32.55,1.02.83,2.26.83,3.71v9.42h-3.27v-8.92c0-1.43-.36-2.53-1.07-3.29-.72-.76-1.69-1.14-2.93-1.14s-2.22.38-2.94,1.14c-.73.76-1.09,1.86-1.09,3.29v8.92h-3.3v-21.44h3.3v7.33c.56-.68,1.27-1.2,2.13-1.56.86-.37,1.8-.55,2.83-.55,1.22,0,2.3.26,3.26.78"/>
                    <path fill="var(--logo-text-fill)" d="M623.17,485.99c.67-1.24,1.57-2.2,2.72-2.88,1.15-.69,2.42-1.03,3.81-1.03,1.26,0,2.35.25,3.29.74.94.49,1.68,1.11,2.25,1.84v-2.32h3.33v15.97h-3.33v-2.38c-.56.75-1.33,1.38-2.29,1.88-.97.5-2.07.75-3.3.75-1.37,0-2.63-.35-3.77-1.06-1.14-.7-2.04-1.69-2.71-2.95-.67-1.27-1-2.7-1-4.3s.33-3.02,1-4.26M634.56,487.44c-.45-.81-1.05-1.43-1.78-1.85-.73-.42-1.53-.64-2.38-.64s-1.64.21-2.38.62c-.73.42-1.33,1.02-1.78,1.83-.46.8-.68,1.75-.68,2.85s.23,2.07.68,2.9c.45.83,1.05,1.46,1.79,1.9.74.43,1.53.65,2.36.65s1.64-.21,2.38-.64c.73-.42,1.33-1.05,1.78-1.87.45-.82.68-1.78.68-2.88s-.23-2.06-.68-2.87"/>
                    <path fill="var(--logo-text-fill)" d="M653.57,482.76c.8-.45,1.75-.68,2.85-.68v3.42h-.84c-1.29,0-2.27.33-2.94.99-.67.66-1,1.8-1,3.42v8.4h-3.3v-15.97h3.3v2.32c.48-.81,1.12-1.44,1.93-1.9"/>
                    <path fill="var(--logo-text-fill)" d="M687.38,482.86c.99.52,1.78,1.3,2.35,2.32.57,1.02.86,2.26.86,3.71v9.42h-3.27v-8.92c0-1.43-.36-2.53-1.07-3.29s-1.69-1.14-2.93-1.14-2.22.38-2.94,1.14c-.72.76-1.09,1.86-1.09,3.29v8.92h-3.27v-8.92c0-1.43-.36-2.53-1.07-3.29-.71-.76-1.69-1.14-2.93-1.14s-2.22.38-2.94,1.14c-.72.76-1.09,1.86-1.09,3.29v8.92h-3.3v-15.96h3.3v1.82c.54-.66,1.23-1.17,2.06-1.53.83-.37,1.72-.55,2.66-.55,1.28,0,2.41.27,3.42.81,1,.54,1.78,1.32,2.32,2.35.48-.97,1.24-1.73,2.26-2.3,1.02-.57,2.12-.85,3.3-.85,1.26,0,2.38.26,3.38.78"/>
                    <path fill="var(--logo-text-fill)" d="M700.21,485.99c.67-1.24,1.57-2.2,2.72-2.88,1.15-.69,2.42-1.03,3.81-1.03,1.26,0,2.35.25,3.29.74.94.49,1.68,1.11,2.25,1.84v-2.32h3.33v15.97h-3.33v-2.38c-.56.75-1.33,1.38-2.29,1.88-.97.5-2.07.75-3.3.75-1.37,0-2.63-.35-3.77-1.06-1.14-.7-2.04-1.69-2.71-2.95-.67-1.27-1-2.7-1-4.3s.33-3.02,1-4.26M711.59,487.44c-.45-.81-1.05-1.43-1.78-1.85-.73-.42-1.53-.64-2.38-.64s-1.64.21-2.38.62c-.73.42-1.33,1.02-1.78,1.83-.46.8-.68,1.75-.68,2.85s.23,2.07.68,2.9c.45.83,1.05,1.46,1.79,1.9.74.43,1.53.65,2.36.65s1.64-.21,2.38-.64c.73-.42,1.33-1.05,1.78-1.87.45-.82.68-1.78.68-2.88s-.23-2.06-.68-2.87"/>
                    <path fill="var(--logo-text-fill)" d="M725.41,485.98c.67-1.25,1.59-2.21,2.77-2.88,1.18-.68,2.53-1.01,4.06-1.01,1.93,0,3.53.46,4.8,1.38,1.26.92,2.12,2.23,2.57,3.93h-3.57c-.29-.79-.75-1.41-1.39-1.85-.64-.45-1.44-.67-2.41-.67-1.35,0-2.43.48-3.23,1.43-.8.96-1.2,2.29-1.2,4.01s.4,3.06,1.2,4.03c.8.97,1.88,1.45,3.23,1.45,1.91,0,3.18-.84,3.8-2.52h3.57c-.46,1.62-1.33,2.91-2.61,3.87-1.27.96-2.86,1.43-4.75,1.43-1.53,0-2.88-.34-4.06-1.03-1.18-.69-2.1-1.65-2.77-2.9-.67-1.25-1-2.69-1-4.33s.33-3.09,1-4.33"/>
                    <polygon fill="var(--logo-text-fill)" points="762.45 482.34 752.66 505.81 749.24 505.81 752.48 498.05 746.2 482.34 749.88 482.34 754.37 494.51 759.03 482.34 762.45 482.34"/>
                  </g>
                </g>
                <g>
                  <path fill="var(--logo-icon-fill)" d="M534.43,429.01c16.88-1.18,18.75,21.08,14.29,32.79-5.37,14.11-19.06,10.43-29.6,4.68-6.69-3.65-18.23-11.85-13.68-20.69,4.23-8.21,20.02-16.15,28.99-16.78"/>
                  <path fill="var(--logo-icon-fill)" d="M446.85,429.01c8.63-.66,20.29,5.16,26.75,10.66,6.6,5.61,9.06,11.24,2.65,18.38-6.48,7.22-22.05,15.67-31.87,13-7.18-1.95-10.15-11.14-10.72-17.75-.78-9.13,1.9-23.42,13.19-24.29"/>
                  <path fill="var(--logo-icon-fill)" d="M509.42,502.69c-7.72,7.72-28.08,7.71-35.27-.74-5.98-7.03-.82-19.87,3.22-26.81,2.86-4.91,8.91-13.59,15.34-13.13,7.17.51,14.36,12.56,16.94,18.5,2.9,6.68,5.63,16.33-.22,22.18"/>
                  <path fill="var(--logo-icon-fill)" d="M491.18,391.65l1.77-.04c7.03.27,16.89,2.83,19.31,10.36,2.8,8.74-4.51,23.19-10.13,29.82-5.71,6.74-11.3,8.82-18.2,1.99-6.48-6.42-14.3-21.78-12.11-30.98,1.91-8.04,12.1-10.95,19.36-11.16"/>
                </g>
              </g>
            </svg>
          </div>
          <div className="nav-controls">
            <div className="badge status-badge">
              <span className="pulse-dot" />
              <span>Waitlist Verification</span>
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

          </div>
        </header>

        <main className="main-content">
          <section className="hero-section">
            {status === "loading" && (
              <div className="glass-card" style={{ padding: "48px 40px", maxWidth: 520, textAlign: "center" }}>
                <div style={{
                  width: 80, height: 80, borderRadius: "50%",
                  background: "rgba(0, 242, 254, 0.1)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  margin: "0 auto 24px",
                }}>
                  <svg className="logo-svg" style={{ width: 40, height: 40, animation: "spin 1.2s linear infinite" }} viewBox="0 0 24 24" fill="none" stroke="#00f2fe" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </div>
                <h1 className="hero-title" style={{ fontSize: "clamp(1.5rem, 3vw, 2.2rem)", marginBottom: 12 }}>
                  <span className="gradient-text">Verifying your email...</span>
                </h1>
                <p className="hero-description" style={{ marginBottom: 0 }}>
                  Please wait while we confirm your waitlist registration.
                </p>
              </div>
            )}

            {status === "success" && (
              <div className="glass-card" style={{ padding: "48px 40px", maxWidth: 520, textAlign: "center" }}>
                <div style={{
                  width: 80, height: 80, borderRadius: "50%",
                  background: "rgba(0, 242, 254, 0.15)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  margin: "0 auto 24px",
                  boxShadow: "0 0 30px rgba(0, 242, 254, 0.3)",
                }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#00f2fe" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
                <h1 className="hero-title" style={{ fontSize: "clamp(1.5rem, 3vw, 2.4rem)", marginBottom: 12 }}>
                  <span className="gradient-text">Congrats, you joined the waitlist successfully!</span>
                </h1>
                <p className="hero-description" style={{ marginBottom: 32 }}>
                  Your email has been verified, and you&apos;ve successfully joined our waitlist. We&apos;ll notify you as soon as we launch.
                </p>
                <Link href="/" className="quick-submit-btn" style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "12px 28px",
                  textDecoration: "none",
                  fontFamily: "var(--font-heading)",
                  fontWeight: 900,
                  fontSize: "0.95rem",
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  Back to Home
                </Link>
              </div>
            )}

            {status === "error" && (
              <div className="glass-card" style={{ padding: "48px 40px", maxWidth: 520, textAlign: "center" }}>
                <div style={{
                  width: 80, height: 80, borderRadius: "50%",
                  background: "rgba(239, 68, 68, 0.1)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  margin: "0 auto 24px",
                }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="15" y1="9" x2="9" y2="15" />
                    <line x1="9" y1="9" x2="15" y2="15" />
                  </svg>
                </div>
                <h1 className="hero-title" style={{ fontSize: "clamp(1.5rem, 3vw, 2.2rem)", marginBottom: 12 }}>
                  <span className="gradient-text">Verification Failed</span>
                </h1>
                <p className="hero-description" style={{ marginBottom: 24 }}>
                  {errorMessage}
                </p>

                <div style={{
                  borderTop: "1px solid var(--card-border)",
                  paddingTop: 24,
                  marginTop: 8,
                }}>
                  <p style={{
                    fontSize: "0.9rem",
                    color: "var(--text-muted)",
                    marginBottom: 16,
                    fontWeight: 500,
                  }}>
                    Didn&apos;t receive the email or link expired? Request a new one:
                  </p>
                  <div style={{
                    display: "flex",
                    gap: 8,
                    maxWidth: 400,
                    margin: "0 auto",
                  }}>
                    <input
                      type="email"
                      placeholder="Your email address"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      style={{
                        flex: 1,
                        padding: "10px 16px",
                        borderRadius: "var(--radius-pill)",
                        border: "1.5px solid var(--card-border)",
                        background: "var(--bg-secondary)",
                        color: "var(--text-main)",
                        fontSize: "0.9rem",
                        fontFamily: "var(--font-body)",
                        fontWeight: 600,
                        outline: "none",
                      }}
                    />
                    <button
                      onClick={handleResendVerification}
                      disabled={resending}
                      className="quick-submit-btn"
                      style={{
                        padding: "10px 20px",
                        fontSize: "0.85rem",
                        opacity: resending ? 0.7 : 1,
                      }}
                    >
                      {resending ? "Sending..." : "Resend"}
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: 24 }}>
                  <Link href="/" style={{
                    color: "var(--accent-cyan)",
                    fontSize: "0.9rem",
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                      <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                    Back to Home
                  </Link>
                </div>
              </div>
            )}
          </section>
        </main>

        <footer className="compact-footer">
          <div className="footer-top">
            <span>&copy; 2026 Excel Medicine Ltd, trading as Excel Rx. Registered in Wales, company number 16920757.</span>
            <div className="footer-tags">
              <a href="https://www.pharmacyregulation.org/registers/pharmacy/name/excel%20rx%20pharmacy" target="_blank" rel="noopener noreferrer" className="footer-link">Registered pharmacy 9013248</a>
            </div>
          </div>
          <div className="footer-details">
            Registered pharmacy address, phone 029 2264 5305, email support@excelrx.co.uk, registered office, ICO reference C1933472
          </div>
        </footer>
      </div>
      {toastMessage && (
        <div className="toast-container">
          <div className={`toast ${!toastVisible ? "toast-hidden" : ""}`}>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default function WaitlistVerifyPage() {
  return (
    <Suspense fallback={
      <div className="coming-soon-root" style={{ background: "var(--bg-primary)", color: "var(--text-main)", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div style={{ color: "var(--text-muted)", fontSize: "1rem" }}>Loading...</div>
      </div>
    }>
      <WaitlistVerifyForm />
    </Suspense>
  );
}
