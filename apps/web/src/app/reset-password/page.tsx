"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { SafetyStrip, Button } from "@excelrx/ui";
import { Lock, AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";

function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params?.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!token) {
      setError("Invalid or missing reset token. Please request a new password reset link.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      setError("Password must contain uppercase, lowercase, a number, and a special character");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token, password }),
      });
      if (res.ok) {
        setSuccess(true);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.detail || data.message || "Reset failed. The link may have expired.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="w-full max-w-md mx-auto px-4 text-center">
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
          <div className="size-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="size-8" />
          </div>
          <h2 className="text-2xl font-extrabold text-ink-primary mb-2">Password reset successful</h2>
          <p className="text-sm text-ink-secondary mb-6 leading-relaxed">
            Your password has been securely updated. You can now sign in with your new credentials.
          </p>
          <Link
            href="/login"
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand py-3.5 px-6 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
          >
            <span>Go to Login</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto px-4">
      <div className="text-center mb-8">
        <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
          Security Update
        </span>
        <h1 className="text-3xl font-extrabold text-ink-primary sm:text-4xl mt-2">
          Set new password
        </h1>
        <p className="text-sm text-ink-secondary mt-2">
          Choose a secure password for your patient account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm space-y-5">
        {!token && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>No reset token found in the URL. Please use the link from your email.</span>
          </div>
        )}
        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="password" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
            New password
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
            Confirm new password
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            placeholder="Repeat your password"
            autoComplete="new-password"
          />
        </div>

        <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full py-3.5 justify-center">
          {loading ? "Resetting password..." : "Update Password"}
        </Button>

        <p className="text-center text-xs text-ink-secondary pt-2">
          <Link href="/login" className="font-bold text-accent-brand hover:underline">
            Back to login
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[75vh] flex items-center">
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center bg-surface-brand">
              <div className="text-center space-y-3">
                <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                <p className="text-sm font-semibold text-ink-muted">Loading...</p>
              </div>
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </section>
      <SafetyStrip />
    </>
  );
}
