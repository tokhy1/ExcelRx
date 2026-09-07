"use client";

import { useState, useEffect, useMemo, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getApiUrl, fetchCsrfToken } from "@/lib/api-client";
import { useAuth, authActions } from "@/lib/auth-store";
import {
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Sparkles,
  ShieldAlert,
} from "lucide-react";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, status, accessToken, csrfToken } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Guard: Monotonic Sequence Checks
  useEffect(() => {
    if (status === "guest") {
      router.push("/login");
    } else if (status === "authenticated" && user) {
      if (!user.emailVerified) {
        router.push("/verify-email");
      } else if (!user.mustChangePassword) {
        // If password is already changed, advance to Step 3 or Dashboard
        const isStaff = (user.roles || []).some((r) =>
          ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"].includes(r),
        );
        if (isStaff && !user.mfaEnabled) {
          router.push("/setup-mfa");
        } else {
          router.push("/");
        }
      }
    }
  }, [status, user, router]);

  // Password Policy Rules
  const requirements = useMemo(() => {
    return [
      { label: "At least 12 characters", met: newPassword.length >= 12 },
      { label: "At least one uppercase letter (A-Z)", met: /[A-Z]/.test(newPassword) },
      { label: "At least one lowercase letter (a-z)", met: /[a-z]/.test(newPassword) },
      { label: "At least one number (0-9)", met: /[0-9]/.test(newPassword) },
      { label: "At least one special character (!@#$%^&*)", met: /[^A-Za-z0-9]/.test(newPassword) },
      { label: "Passwords match", met: newPassword.length > 0 && newPassword === confirmPassword },
    ];
  }, [newPassword, confirmPassword]);

  const metCount = requirements.filter((r) => r.met).length;
  const allMet = metCount === requirements.length;
  const strengthPercent = Math.round((metCount / requirements.length) * 100);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!allMet) {
      setError("Please ensure all password policy requirements are satisfied.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("New password cannot be the same as your temporary password.");
      return;
    }

    setError("");
    setSuccessMsg("");
    setLoading(true);

    try {
      const activeCsrf = csrfToken || (await fetchCsrfToken());
      const res = await fetch(`${getApiUrl()}/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...(activeCsrf ? { "X-CSRF-Token": activeCsrf } : {}),
        },
        credentials: "include",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const errMsg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
        throw new Error(errMsg || data.detail || "Failed to update password");
      }

      const data = await res.json();
      setSuccessMsg("Password changed successfully! Advancing to Step 3: Enable MFA...");

      if (data.accessToken && data.user) {
        authActions.setSession(
          data.user,
          data.accessToken,
          csrfToken || undefined,
        );
      } else if (user) {
        authActions.setSession(
          { ...user, mustChangePassword: false },
          accessToken || "",
          csrfToken || undefined,
        );
      }

      // Auto-advance to Step 3 (Setup MFA)
      setTimeout(() => {
        router.push("/setup-mfa");
      }, 1500);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to change password");
    } finally {
      setLoading(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-brand p-4">
        <div className="text-center p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-xl max-w-sm w-full mx-auto animate-fade-in">
          <div className="w-12 h-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto mb-4" />
          <h2 className="text-base font-extrabold text-ink-primary">ExcelRx Security Portal</h2>
          <p className="text-xs text-ink-muted mt-1">Verifying password requirements...</p>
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
              <Sparkles className="size-3.5" /> Step 2 of 3: Set Mandatory Password
            </span>
            <span>Security Onboarding</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-2 rounded-full bg-emerald-500" />
            <div className="h-2 rounded-full bg-accent-brand" />
            <div className="h-2 rounded-full bg-slate-200" />
          </div>
          <div className="flex justify-between text-[11px] font-semibold text-ink-muted mt-2">
            <span className="text-emerald-600 font-bold">✓ 1. Verified</span>
            <span className="text-accent-brand font-bold">2. Change Password</span>
            <span>3. Enable MFA</span>
          </div>
        </div>

        {/* Main Card */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xl space-y-8">
          {/* Logo & Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand shadow-md">
              <KeyRound className="size-7 text-accent-brand" />
            </div>
            <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
              Set New Strong Password
            </h1>
            <p className="text-xs text-ink-muted max-w-md mx-auto">
              You are logging in with a temporary password. Under NHS &amp; GPhC digital clinical governance, you must establish a permanent high-entropy password.
            </p>
          </div>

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

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Current Temporary Password */}
            <div>
              <label htmlFor="currentPassword" className="block text-xs font-bold text-ink-muted uppercase mb-1.5">
                Current Temporary Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
                <input
                  id="currentPassword"
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
                  placeholder="Enter initial temporary password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary p-1"
                  aria-label="Toggle password visibility"
                >
                  {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label htmlFor="newPassword" className="block text-xs font-bold text-ink-muted uppercase mb-1.5">
                New Secure Password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
                <input
                  id="newPassword"
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
                  placeholder="Minimum 12 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary p-1"
                  aria-label="Toggle password visibility"
                >
                  {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-bold text-ink-muted uppercase mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
                <input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
                  placeholder="Re-enter new secure password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary p-1"
                  aria-label="Toggle password visibility"
                >
                  {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {/* Password Strength Meter */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ink-muted uppercase">Password Strength</span>
                <span
                  className={`font-bold ${
                    strengthPercent === 100
                      ? "text-emerald-600"
                      : strengthPercent >= 60
                      ? "text-amber-600"
                      : "text-rose-600"
                  }`}
                >
                  {strengthPercent === 100 ? "Excellent" : strengthPercent >= 60 ? "Moderate" : "Weak"} ({strengthPercent}%)
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    strengthPercent === 100
                      ? "bg-emerald-500"
                      : strengthPercent >= 60
                      ? "bg-amber-500"
                      : "bg-rose-500"
                  }`}
                  style={{ width: `${strengthPercent}%` }}
                />
              </div>

              {/* Requirement Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {requirements.map((req, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 text-[11px]">
                    {req.met ? (
                      <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="size-3.5 text-slate-300 shrink-0" />
                    )}
                    <span className={req.met ? "text-ink-primary font-medium" : "text-ink-muted"}>
                      {req.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !allMet}
              className="w-full py-3 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold shadow-md hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="size-4 rounded-full border-2 border-surface-brand/30 border-t-surface-brand animate-spin" />
              ) : (
                <>
                  Update Password & Proceed to MFA
                  <ArrowRight className="size-4 text-accent-brand" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Security Footer Notice */}
        <div className="text-center text-[11px] text-ink-muted flex items-center justify-center gap-1.5">
          <ShieldAlert className="size-3.5 text-ink-muted" />
          <span>Argon2id Memory-Hard Hash • HIBP Breach Database Verification Active</span>
        </div>
      </div>
    </div>
  );
}
