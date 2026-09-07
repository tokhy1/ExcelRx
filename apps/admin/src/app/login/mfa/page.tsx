"use client";

import { useState, FormEvent, Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getApiUrl, fetchCsrfToken } from "@/lib/api-client";
import { authActions } from "@/lib/auth-store";
import {
  KeyRound,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Lock,
} from "lucide-react";

export default function MfaLoginPageWrapper() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface-brand p-4">
          <div className="text-center p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-xl max-w-sm w-full mx-auto animate-fade-in">
            <div className="w-12 h-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto mb-4" />
            <h2 className="text-base font-extrabold text-ink-primary">ExcelRx Two-Factor Auth</h2>
            <p className="text-xs text-ink-muted mt-1">Preparing authentication session...</p>
          </div>
        </div>
      }
    >
      <MfaLoginPage />
    </Suspense>
  );
}

function MfaLoginPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [mfaToken, setMfaToken] = useState("");
  const router = useRouter();

  useEffect(() => {
    const token = sessionStorage.getItem("mfaToken");
    if (!token) {
      router.push("/login");
      return;
    }
    setMfaToken(token);
  }, [router]);

  async function executeLogin(codeToUse: string, recoveryToUse: string, isRecovery: boolean) {
    setError("");
    setLoading(true);

    try {
      const csrfToken = await fetchCsrfToken();
      const endpoint = isRecovery ? "/auth/mfa/recovery" : "/auth/mfa/login-verify";
      const body = isRecovery
        ? { mfaToken, recoveryCode: recoveryToUse }
        : { mfaToken, code: codeToUse };

      const res = await fetch(`${getApiUrl()}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        },
        credentials: "include",
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || data.message || "Verification code invalid");
      }

      const data = await res.json();
      sessionStorage.removeItem("mfaToken");
      authActions.setSession(data.user, data.accessToken, csrfToken ?? undefined);
      router.push("/");
    } catch (err: unknown) {
      setError((err as Error).message || "Verification failed");
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    executeLogin(code, recoveryCode, useRecovery);
  }

  function handleCodeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const newCode = e.target.value.replace(/\D/g, "");
    setCode(newCode);
    if (newCode.length === 6) {
      executeLogin(newCode, recoveryCode, useRecovery);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient blurs */}
      <div className="absolute -top-40 -right-40 size-96 rounded-full bg-accent-brand/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 size-96 rounded-full bg-mint/15 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fade-in">
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xl space-y-8">
          <div className="text-center space-y-2">
            <div className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand shadow-md">
              <KeyRound className="size-7 text-accent-brand" />
            </div>
            <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
              Two-Factor Authentication
            </h1>
            <p className="text-xs text-ink-muted">
              {useRecovery
                ? "Enter one of your emergency recovery codes"
                : "Enter the 6-digit code from your authenticator app"}
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 animate-slide-up">
              <AlertCircle className="size-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {useRecovery ? (
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1.5">
                  Backup Recovery Code
                </label>
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  required
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-ink-primary text-center tracking-widest focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  placeholder="XXXX-XXXX-XXXX"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-ink-muted uppercase mb-1.5 text-center">
                  6-Digit Security Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={code}
                  onChange={handleCodeChange}
                  required
                  maxLength={6}
                  autoFocus
                  className="w-full py-3.5 px-4 rounded-2xl bg-slate-50 border border-slate-200 text-2xl font-extrabold text-ink-primary text-center tracking-[0.4em] focus:bg-surface-light focus:border-accent-brand focus:outline-none"
                  placeholder="000000"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
            >
              <span>{loading ? "Verifying token..." : "Authenticate Session"}</span>
              <ArrowRight className="size-4" />
            </button>
          </form>

          <div className="flex flex-col items-center gap-3 pt-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setUseRecovery(!useRecovery);
                setError("");
                setCode("");
              }}
              className="font-bold text-accent-brand hover:underline"
            >
              {useRecovery ? "Use authenticator code instead" : "Lost phone? Use recovery code"}
            </button>

            <button
              type="button"
              onClick={() => router.push("/login")}
              className="inline-flex items-center gap-1 text-ink-muted hover:text-ink-primary font-medium"
            >
              <ArrowLeft className="size-3.5" /> Back to email sign in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
