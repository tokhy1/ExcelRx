"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authActions } from "@/lib/auth-store";
import { fetchCsrfToken, getApiUrl } from "@/lib/api-client";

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
              : "Please verify your email first. Check your inbox for the verification link.",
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
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="w-full max-w-md mx-4 text-center">
          <div className="bg-white rounded-2xl shadow-card p-6 sm:p-8">
            <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <svg className="w-7 h-7 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="font-display text-xl font-bold text-text-primary mb-2">Two-Factor Authentication</h2>
            <p className="text-text-secondary text-sm mb-6">Enter the code from your authenticator app</p>

            {mfaError && <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{mfaError}</div>}

            {!useRecovery ? (
              <form onSubmit={handleMfaVerify} className="space-y-5">
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  className="input-field w-full text-center text-2xl tracking-[0.3em]"
                />
                <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                  {loading ? "Verifying..." : "Verify"}
                </button>
                <button type="button" onClick={() => setUseRecovery(true)} className="text-sm text-primary hover:underline">
                  Use recovery code instead
                </button>
              </form>
            ) : (
              <form onSubmit={handleMfaRecovery} className="space-y-5">
                <input
                  type="text"
                  required
                  placeholder="Enter recovery code"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  className="input-field"
                />
                <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                  {loading ? "Verifying..." : "Recover Account"}
                </button>
                <button type="button" onClick={() => setUseRecovery(false)} className="text-sm text-text-secondary hover:underline">
                  Back to TOTP code
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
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
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
      <div className="w-full max-w-md mx-4">
        <div className="text-center mb-8">
          <h1 className="font-display text-display-sm font-bold text-text-primary mb-2">Welcome back</h1>
          <p className="text-text-secondary">Sign in to your ExcelRx account</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-card p-6 sm:p-8 space-y-5">
          {error && <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error">{error}</div>}
          {resendMsg && <div className="p-3 bg-success/10 border border-success/20 rounded-xl text-sm text-success">{resendMsg}</div>}
          {verifyEmail && error.includes("verify your email") && (
            <button type="button" onClick={handleResend} disabled={resending} className="text-sm text-primary hover:underline w-full text-center">
              {resending ? "Sending..." : "Resend verification email"}
            </button>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-primary mb-1.5">Email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" placeholder="you@example.com" autoComplete="email" />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text-primary mb-1.5">Password</label>
            <input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" placeholder="Enter your password" autoComplete="current-password" />
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-gray-300 text-primary focus:ring-primary"
              />
              Remember me
            </label>
            <Link href="/forgot-password" className="text-sm font-medium text-primary hover:text-primary-light">Forgot password?</Link>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">{loading ? "Signing in..." : "Sign In"}</button>

          <p className="text-center text-sm text-text-secondary">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium text-primary hover:text-primary-light">Create account</Link>
          </p>
        </form>

        {isDev && (
          <div className="mt-4 p-3 bg-primary/5 rounded-xl text-xs text-text-secondary">
            <p className="font-medium text-text-primary mb-1">Demo info:</p>
            <p>1. Register first at <Link href="/register" className="text-primary underline">/register</Link></p>
            <p>2. Verify email via MailHog at <a href="http://localhost:8025" target="_blank" rel="noopener noreferrer" className="text-primary underline">localhost:8025</a></p>
            <p>3. Then login here with your credentials</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] flex items-center justify-center"><div className="text-text-secondary">Loading...</div></div>}>
      <LoginForm />
    </Suspense>
  );
}
