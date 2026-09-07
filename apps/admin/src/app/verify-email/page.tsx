"use client";

import { useState, useEffect, Suspense, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getApiUrl, fetchCsrfToken } from "@/lib/api-client";
import { useAuth, authActions } from "@/lib/auth-store";
import {
  MailCheck,
  KeyRound,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Stethoscope,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, status, accessToken, csrfToken } = useAuth();

  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Auto-fill or auto-verify if token is provided in query params
  useEffect(() => {
    const queryToken = searchParams.get("token");
    if (queryToken) {
      setToken(queryToken);
    }
  }, [searchParams]);

  // If already verified, forward to next monotonic step
  useEffect(() => {
    if (status === "authenticated" && user?.emailVerified) {
      if (user.mustChangePassword) {
        router.push("/change-password");
      } else if (
        user.roles?.some((r) =>
          ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"].includes(r),
        ) &&
        !user.mfaEnabled
      ) {
        router.push("/setup-mfa");
      } else {
        router.push("/");
      }
    }
  }, [status, user, router]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    if (!token.trim()) return;

    setError("");
    setSuccessMsg("");
    setLoading(true);

    try {
      const activeCsrf = csrfToken || (await fetchCsrfToken());
      const res = await fetch(`${getApiUrl()}/auth/verify-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeCsrf ? { "X-CSRF-Token": activeCsrf } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ token: token.trim() }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || data.detail || "Invalid or expired verification token");
      }

      setSuccessMsg("Email verified successfully! Advancing to Step 2: Set New Password...");

      // Update local state if authenticated
      if (user) {
        authActions.setSession(
          { ...user, emailVerified: true },
          accessToken || "",
          csrfToken || undefined,
        );
      }

      // Auto-advance to Step 2 after 1.2s
      setTimeout(() => {
        router.push("/change-password");
      }, 1200);
    } catch (err: unknown) {
      setError((err as Error).message || "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    const targetEmail = user?.email || searchParams.get("email");
    if (!targetEmail) {
      setError("Please log in or provide your email address to resend verification.");
      return;
    }

    setError("");
    setSuccessMsg("");
    setResending(true);

    try {
      const activeCsrf = csrfToken || (await fetchCsrfToken());
      const res = await fetch(`${getApiUrl()}/auth/resend-verification`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeCsrf ? { "X-CSRF-Token": activeCsrf } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ email: targetEmail }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to resend verification email");
      }

      setSuccessMsg(`A new verification email has been dispatched to ${targetEmail}.`);
      setResendCooldown(60);
    } catch (err: unknown) {
      setError((err as Error).message || "Could not resend verification email");
    } finally {
      setResending(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-brand p-4">
        <div className="text-center p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-xl max-w-sm w-full mx-auto animate-fade-in">
          <div className="w-12 h-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto mb-4" />
          <h2 className="text-base font-extrabold text-ink-primary">ExcelRx Security Verification</h2>
          <p className="text-xs text-ink-muted mt-1">Checking email verification status...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient background glows */}
      <div className="absolute -top-40 -right-40 size-96 rounded-full bg-accent-brand/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 size-96 rounded-full bg-mint/15 blur-3xl pointer-events-none" />

      <div className="w-full max-w-xl relative z-10 animate-fade-in space-y-6">
        {/* Step Progression Bar */}
        <div className="rounded-2xl border border-slate-200/80 bg-surface-light p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-ink-muted mb-3">
            <span className="text-accent-brand flex items-center gap-1.5">
              <Sparkles className="size-3.5" /> Step 1 of 3: Email Verification
            </span>
            <span>Security Onboarding</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-2 rounded-full bg-accent-brand" />
            <div className="h-2 rounded-full bg-slate-200" />
            <div className="h-2 rounded-full bg-slate-200" />
          </div>
          <div className="flex justify-between text-[11px] font-semibold text-ink-muted mt-2">
            <span className="text-accent-brand font-bold">1. Verify Email</span>
            <span>2. Change Password</span>
            <span>3. Enable MFA</span>
          </div>
        </div>

        {/* Main Card */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xl space-y-8">
          {/* Logo & Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand shadow-md">
              <MailCheck className="size-7 text-accent-brand" />
            </div>
            <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
              Verify Staff Email Address
            </h1>
            <p className="text-xs text-ink-muted max-w-md mx-auto">
              To protect clinical records, every staff member must verify their corporate
              <span className="font-semibold text-ink-primary"> @excelrx.co.uk </span>
              email before setting a new password.
            </p>
          </div>

          {/* Account Indicator */}
          {user?.email && (
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-100/80 border border-slate-200 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
                <span className="font-medium text-ink-muted">Account:</span>
                <span className="font-bold text-ink-primary">{user.email}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                Pending Verification
              </span>
            </div>
          )}

          {/* Success Banner */}
          {successMsg && (
            <div className="flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 animate-slide-up">
              <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 animate-slide-up">
              <AlertCircle className="size-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Verification Form */}
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label htmlFor="token" className="block text-xs font-bold text-ink-muted uppercase mb-1.5">
                Email Verification Code / Token
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
                <input
                  id="token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
                  placeholder="Paste the verification token from your email"
                />
              </div>
              <p className="text-[11px] text-ink-muted mt-1.5">
                Check your inbox or spam folder for the email sent from <span className="font-semibold">support@excelrx.co.uk</span>.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !token.trim()}
              className="w-full py-3 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold shadow-md hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="size-4 rounded-full border-2 border-surface-brand/30 border-t-surface-brand animate-spin" />
              ) : (
                <>
                  Verify Email & Continue
                  <ArrowRight className="size-4 text-accent-brand" />
                </>
              )}
            </button>
          </form>

          {/* Resend Action */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <span className="text-ink-muted">Didn&apos;t receive the email?</span>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || resendCooldown > 0}
              className="inline-flex items-center gap-1.5 font-bold text-accent-brand hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
            >
              <RefreshCw className={`size-3.5 ${resending ? "animate-spin" : ""}`} />
              {resendCooldown > 0
                ? `Resend available in ${resendCooldown}s`
                : resending
                ? "Sending..."
                : "Resend Verification Email"}
            </button>
          </div>
        </div>

        {/* Security Footer Notice */}
        <div className="text-center text-[11px] text-ink-muted flex items-center justify-center gap-1.5">
          <ShieldAlert className="size-3.5 text-ink-muted" />
          <span>ExcelRx Clinical Governance Compliance • ISO 27001 & DSP Toolkit Certified</span>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="size-8 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
