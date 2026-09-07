"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SafetyStrip, Button } from "@excelrx/ui";
import { ShieldCheck, Mail, AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";

const isDev = process.env.NODE_ENV === "development";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [consents, setConsents] = useState({ data: false, gp: false, terms: false });

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (
      !/[A-Z]/.test(form.password) ||
      !/[a-z]/.test(form.password) ||
      !/[0-9]/.test(form.password) ||
      !/[^A-Za-z0-9]/.test(form.password)
    ) {
      setError("Password must contain uppercase, lowercase, a number, and a special character");
      return;
    }
    if (!consents.data || !consents.gp || !consents.terms) {
      setError("Please provide all required clinical consents to continue");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/auth/register`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            email: form.email,
            password: form.password,
            firstName: form.firstName,
            lastName: form.lastName,
            phone: form.phone,
            dateOfBirth: form.dateOfBirth,
            termsAccepted: consents.terms,
            dataProcessingConsent: consents.data,
            gpNotificationConsent: consents.gp,
          }),
        }
      );
      const data = await res.json();
      if (res.ok || res.status === 201) {
        setSuccess(true);
      } else {
        const msg =
          data.detail ||
          data.message ||
          (Array.isArray(data.errors)
            ? data.errors.map((e: { message?: string }) => e.message).join(", ")
            : "Registration failed");
        setError(msg);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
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
                We have sent an activation link to <strong className="text-ink-primary">{form.email}</strong>. Please click the link to verify your account.
              </p>
              {isDev && (
                <p className="text-xs text-ink-muted mb-6 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  In local development, check MailHog at{" "}
                  <a href="http://localhost:8025" target="_blank" rel="noopener noreferrer" className="text-accent-brand font-bold underline">
                    localhost:8025
                  </a>.
                </p>
              )}
              <Link
                href="/login"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand py-3.5 px-6 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                <span>Go to Login</span>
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
      <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32">
        <div className="w-full max-w-xl mx-auto px-4">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
              New Patient Account
            </span>
            <h1 className="text-3xl font-extrabold text-ink-primary sm:text-4xl mt-2">
              Create your account
            </h1>
            <p className="text-sm text-ink-secondary mt-2">
              Register to start confidential doctor consultations and manage prescriptions.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-5">
            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="firstName" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                  First name <span className="text-red-500">*</span>
                </label>
                <input
                  id="firstName"
                  type="text"
                  required
                  value={form.firstName}
                  onChange={(e) => update("firstName", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                  placeholder="John"
                />
              </div>
              <div>
                <label htmlFor="lastName" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                  Last name <span className="text-red-500">*</span>
                </label>
                <input
                  id="lastName"
                  type="text"
                  required
                  value={form.lastName}
                  onChange={(e) => update("lastName", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                  placeholder="Smith"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                Email address <span className="text-red-500">*</span>
              </label>
              <input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="phone" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                  Phone number <span className="text-red-500">*</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => update("phone", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                  placeholder="+44 7123 456789"
                />
              </div>
              <div>
                <label htmlFor="dateOfBirth" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                  Date of birth <span className="text-red-500">*</span>
                </label>
                <input
                  id="dateOfBirth"
                  type="date"
                  required
                  value={form.dateOfBirth}
                  onChange={(e) => update("dateOfBirth", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                Password <span className="text-red-500">*</span>
              </label>
              <input
                id="password"
                type="password"
                required
                value={form.password}
                onChange={(e) => update("password", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                placeholder="Min 8 chars (A-Z, a-z, 0-9, special)"
                autoComplete="new-password"
              />
              <p className="text-[11px] text-ink-muted mt-1">
                At least 8 characters including uppercase, lowercase, a number, and a symbol.
              </p>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
                Confirm password <span className="text-red-500">*</span>
              </label>
              <input
                id="confirmPassword"
                type="password"
                required
                value={form.confirmPassword}
                onChange={(e) => update("confirmPassword", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                placeholder="Re-enter password"
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-3 pt-2">
              <label className="flex items-start gap-3 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={consents.data}
                  onChange={(e) => setConsents((p) => ({ ...p, data: e.target.checked }))}
                  className="size-4 rounded border-slate-300 text-accent-brand accent-accent-brand mt-0.5"
                />
                <span>
                  I consent to Excel Rx processing my health data to manage my medical care and pharmacy services, as described in the{" "}
                  <Link href="/privacy-policy" target="_blank" className="font-bold text-accent-brand underline">
                    Privacy Notice
                  </Link>.
                </span>
              </label>

              <label className="flex items-start gap-3 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={consents.gp}
                  onChange={(e) => setConsents((p) => ({ ...p, gp: e.target.checked }))}
                  className="size-4 rounded border-slate-300 text-accent-brand accent-accent-brand mt-0.5"
                />
                <span>
                  I consent to my registered GP practice being notified where clinically necessary for safe patient continuity of care.
                </span>
              </label>

              <label className="flex items-start gap-3 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={consents.terms}
                  onChange={(e) => setConsents((p) => ({ ...p, terms: e.target.checked }))}
                  className="size-4 rounded border-slate-300 text-accent-brand accent-accent-brand mt-0.5"
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank" className="font-bold text-accent-brand underline">
                    Terms &amp; Conditions
                  </Link>{" "}
                  and confirm I am 18 years of age or older.
                </span>
              </label>
            </div>

            <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full py-3.5 justify-center">
              {loading ? "Creating your account..." : "Create Patient Account"}
            </Button>

            <p className="text-center text-xs text-ink-secondary pt-2">
              Already registered?{" "}
              <Link href="/login" className="font-bold text-accent-brand hover:underline">
                Sign in to your account
              </Link>
            </p>
          </form>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}