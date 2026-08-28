"use client";

import { useState } from "react";
import Link from "next/link";
import { SafetyStrip, Button } from "@excelrx/ui";
import { Mail, AlertCircle, ArrowRight } from "lucide-react";

const isDev = process.env.NODE_ENV === "development";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email }),
      });
      setSent(true);
    } catch {
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <>
        <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[70vh] flex items-center">
          <div className="w-full max-w-md mx-auto px-4 text-center">
            <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
              <div className="size-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                <Mail className="size-8" />
              </div>
              <h2 className="text-2xl font-extrabold text-ink-primary mb-2">Check your email</h2>
              <p className="text-sm text-ink-secondary mb-4 leading-relaxed">
                If an account exists for <strong className="text-ink-primary">{email}</strong>, we have dispatched a password reset link.
              </p>
              {isDev && (
                <p className="text-xs text-ink-muted mb-6 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  In development, check MailHog at{" "}
                  <a href="http://localhost:8025" target="_blank" rel="noopener noreferrer" className="text-accent-brand font-bold underline">
                    localhost:8025
                  </a>.
                </p>
              )}
              <Link
                href="/login"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand py-3.5 px-6 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                <span>Back to Login</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>
        <SafetyStrip />
      </>
    );
  }

  return (
    <>
      <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[75vh] flex items-center">
        <div className="w-full max-w-md mx-auto px-4">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              Account Recovery
            </span>
            <h1 className="text-3xl font-extrabold text-ink-primary sm:text-4xl mt-2">
              Forgot password?
            </h1>
            <p className="text-sm text-ink-secondary mt-2">
              Enter your email address and we will send you a password reset link.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm space-y-5">
            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>

            <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full py-3.5 justify-center">
              {loading ? "Sending..." : "Send Reset Link"}
            </Button>

            <p className="text-center text-xs text-ink-secondary pt-2">
              Remembered your password?{" "}
              <Link href="/login" className="font-bold text-accent-brand hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}