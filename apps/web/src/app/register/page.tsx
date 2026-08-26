"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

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
  const [consents, setConsents] = useState({ data: false, gp: false });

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
    if (!/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/[0-9]/.test(form.password) || !/[^A-Za-z0-9]/.test(form.password)) {
      setError("Password must contain uppercase, lowercase, a number, and a special character");
      return;
    }
    if (!consents.data || !consents.gp) {
      setError("Please provide your consent to continue");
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
          }),
        },
      );
      const data = await res.json();
      if (res.ok || res.status === 201) {
        setSuccess(true);
      } else {
        const msg = data.detail || data.message || (Array.isArray(data.errors) ? data.errors.map((e: any) => e.message).join(", ") : "Registration failed");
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
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="w-full max-w-md mx-4 text-center">
          <div className="bg-white rounded-2xl shadow-card p-8">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="font-display text-xl font-bold text-text-primary mb-2">Check your email</h2>
            <p className="text-text-secondary mb-4">
              We&apos;ve sent a verification link to <span className="font-medium text-text-primary">{form.email}</span>.
            </p>
            {isDev && (
              <p className="text-sm text-text-muted mb-6">
                In development, check MailHog at <a href="http://localhost:8025" target="_blank" rel="noopener noreferrer" className="text-primary underline">localhost:8025</a> for the email.
              </p>
            )}
            <Link href="/login" className="btn-primary inline-flex">Go to Login</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm py-12">
      <div className="w-full max-w-lg mx-4">
        <div className="text-center mb-8">
          <h1 className="font-display text-display-sm font-bold text-text-primary mb-2">Create your account</h1>
          <p className="text-text-secondary">Join ExcelRx for expert healthcare at your fingertips</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-card p-6 sm:p-8 space-y-4">
          {error && (
            <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error">{error}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="firstName" className="block text-sm font-medium text-text-primary mb-1.5">First name <span className="text-error">*</span></label>
              <input id="firstName" type="text" required value={form.firstName} onChange={(e) => update("firstName", e.target.value)} className="input-field" placeholder="John" />
            </div>
            <div>
              <label htmlFor="lastName" className="block text-sm font-medium text-text-primary mb-1.5">Last name <span className="text-error">*</span></label>
              <input id="lastName" type="text" required value={form.lastName} onChange={(e) => update("lastName", e.target.value)} className="input-field" placeholder="Smith" />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-primary mb-1.5">Email <span className="text-error">*</span></label>
            <input id="email" type="email" required value={form.email} onChange={(e) => update("email", e.target.value)} className="input-field" placeholder="you@example.com" autoComplete="email" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-text-primary mb-1.5">Phone <span className="text-error">*</span></label>
              <input id="phone" type="tel" required value={form.phone} onChange={(e) => update("phone", e.target.value)} className="input-field" placeholder="+44 20 1234 5678" pattern="^\+?[\d\s\-()]{7,20}$" />
            </div>
            <div>
              <label htmlFor="dateOfBirth" className="block text-sm font-medium text-text-primary mb-1.5">Date of birth <span className="text-error">*</span></label>
              <input id="dateOfBirth" type="date" required value={form.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)} className="input-field" />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text-primary mb-1.5">Password <span className="text-error">*</span></label>
            <input id="password" type="password" required value={form.password} onChange={(e) => update("password", e.target.value)} className="input-field" placeholder="Min 8 chars, with A-Z, a-z, 0-9, !@#" autoComplete="new-password" />
            <p className="text-xs text-text-muted mt-1">At least 8 characters with uppercase, lowercase, a number, and a special character.</p>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-text-primary mb-1.5">Confirm password <span className="text-error">*</span></label>
            <input id="confirmPassword" type="password" required value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} className="input-field" placeholder="Repeat your password" autoComplete="new-password" />
          </div>

          <label className="flex items-start gap-2 text-sm text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              required
              checked={consents.data}
              onChange={(e) => setConsents((p) => ({ ...p, data: e.target.checked }))}
              className="rounded border-gray-300 text-primary focus:ring-primary mt-0.5"
            />
            <span>I consent to ExcelRx processing my personal data to create and manage my account and provide pharmacy services, as described in the <Link href="/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link>.</span>
          </label>

          <label className="flex items-start gap-2 text-sm text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              required
              checked={consents.gp}
              onChange={(e) => setConsents((p) => ({ ...p, gp: e.target.checked }))}
              className="rounded border-gray-300 text-primary focus:ring-primary mt-0.5"
            />
            <span>I consent to my GP being contacted by ExcelRx if clinically necessary for my care (for example, to verify prescriptions or medical history).</span>
          </label>

          <label className="flex items-start gap-2 text-sm text-text-secondary cursor-pointer">
            <input type="checkbox" required className="rounded border-gray-300 text-primary focus:ring-primary mt-0.5" />
            <span>I agree to the <Link href="/terms" className="text-primary hover:underline">Terms &amp; Conditions</Link> and <Link href="/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link></span>
          </label>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? "Creating account..." : "Create Account"}
          </button>

          <p className="text-center text-sm text-text-secondary">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary hover:text-primary-light">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}