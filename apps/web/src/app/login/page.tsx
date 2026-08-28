"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authActions } from "@/lib/auth-store";
import { fetchCsrfToken, getApiUrl } from "@/lib/api-client";
import { SafetyStrip, Button } from "@excelrx/ui";
import { ShieldCheck, Lock, AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";

const isDev = process.env.NODE_ENV === "development";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = params?.get("redirect") || "/account";
  const apiUrl = getApiUrl();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [mfaToken, setMfaToken] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [mfaError, setMfaError] = useState("");
  const [verifyEmail, setVerifyEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMsg, setResendMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();

      if (res.ok) {
        if ((data as any).mfaRequired) {
          authActions.setMfaPending((data as any).mfaToken);
          setMfaToken((data as any).mfaToken);
        } else {
          const csrf = await fetchCsrfToken();
          authActions.setSession(data.user, data.accessToken, csrf ?? undefined);
          router.push(redirect);
        }
      } else {
        const msg = (data as any).detail || (data as any).message || "Invalid email or password";
        if ((msg as string).includes("verify your email")) {
          setError(
            isDev
              ? "Please verify your email first. Check MailHog at localhost:8025 for the verification link."
              : "Please verify your email first. Check your inbox for the verification link."
          );
          setVerifyEmail(email);
        } else {
          setError(msg as string);
        }
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaError("");
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/auth/mfa/login-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mfaToken, totpCode }),
      });
      const data = await res.json();
      if (res.ok) {
        const csrf = await fetchCsrfToken();
        authActions.setSession(data.user, data.accessToken, csrf ?? undefined);
        router.push(redirect);
      } else {
        setMfaError((data as any).detail || (data as any).message || "Invalid TOTP code.");
      }
    } catch {
      setMfaError("Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleMfaRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaError("");
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/auth/mfa/recovery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mfaToken, recoveryCode }),
      });
      const data = await res.json();
      if (res.ok) {
        const csrf = await fetchCsrfToken();
        authActions.setSession(data.user, data.accessToken, csrf ?? undefined);
        router.push(redirect);
      } else {
        setMfaError((data as any).detail || (data as any).message || "Invalid recovery code.");
      }
    } catch {
      setMfaError("Network error");
    } finally {
      setLoading(false);
    }
  };

  if (mfaToken) {
    return (
      <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[70vh] flex items-center">
        <div className="w-full max-w-md mx-auto px-4 text-center">
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
            <div className="size-16 rounded-full bg-accent-brand/10 text-accent-brand flex items-center justify-center mx-auto mb-4">
              <ShieldCheck className="size-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-ink-primary mb-2">Two-Factor Authentication</h2>
            <p className="text-ink-secondary text-xs mb-6">Enter the 6-digit verification code from your authenticator app.</p>

            {mfaError && (
              <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{mfaError}</span>
              </div>
            )}

            {!useRecovery ? (
              <form onSubmit={handleMfaVerify} className="space-y-4">
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-center text-2xl font-mono tracking-[0.3em] text-ink-primary focus:border-accent-brand focus:outline-none"
                />
                <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full justify-center">
                  {loading ? "Verifying..." : "Verify Code"}
                </Button>
                <button type="button" onClick={() => setUseRecovery(true)} className="text-xs font-bold text-accent-brand hover:underline">
                  Use emergency recovery code instead
                </button>
              </form>
            ) : (
              <form onSubmit={handleMfaRecovery} className="space-y-4">
                <input
                  type="text"
                  required
                  placeholder="Enter 16-digit recovery code"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
                />
                <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full justify-center">
                  {loading ? "Verifying..." : "Recover Account"}
                </Button>
                <button type="button" onClick={() => setUseRecovery(false)} className="text-xs font-bold text-ink-muted hover:underline">
                  Back to 6-digit code
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    );
  }

  const handleResend = async () => {
    setResending(true);
    setResendMsg("");
    try {
      await fetch(`${apiUrl}/auth/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: verifyEmail }),
      });
      setResendMsg(isDev ? "Verification email resent. Check MailHog." : "Verification email resent. Check your inbox.");
    } catch {
      setResendMsg("Failed to resend. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[75vh] flex items-center">
      <div className="w-full max-w-md mx-auto px-4">
        <div className="text-center mb-8">
          <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
            Patient Portal
          </span>
          <h1 className="text-3xl font-extrabold text-ink-primary sm:text-4xl mt-2">
            Welcome back
          </h1>
          <p className="text-sm text-ink-secondary mt-2">
            Sign in to access your consultations, prescriptions, and orders.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm space-y-5">
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {resendMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-700 font-semibold flex items-center gap-2">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{resendMsg}</span>
            </div>
          )}
          {verifyEmail && error.includes("verify your email") && (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="text-xs font-bold text-accent-brand hover:underline w-full text-center"
            >
              {resending ? "Sending..." : "Resend verification email"}
            </button>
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
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none transition-colors"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none transition-colors"
              placeholder="Enter your password"
              autoComplete="current-password"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="size-4 rounded border-slate-300 text-accent-brand accent-accent-brand"
              />
              Remember me
            </label>
            <Link href="/forgot-password" className="text-xs font-bold text-accent-brand hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full py-3.5 justify-center">
            {loading ? "Signing in..." : "Sign In to Account"}
          </Button>

          <p className="text-center text-xs text-ink-secondary pt-2">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-bold text-accent-brand hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}

export default function LoginPage() {
  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-[70vh] flex items-center justify-center bg-surface-brand">
            <div className="text-center space-y-3">
              <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
              <p className="text-sm font-semibold text-ink-muted">Loading sign in...</p>
            </div>
          </div>
        }
      >
        <LoginForm />
      </Suspense>
      <SafetyStrip />
    </>
  );
}
