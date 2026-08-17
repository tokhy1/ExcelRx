"use client";

import { useState, FormEvent, Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getApiUrl, fetchCsrfToken } from "@/lib/api-client";
import { authActions } from "@/lib/auth-store";

export default function MfaLoginPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" /></div>}>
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

  // Issue #20: Read MFA token from sessionStorage instead of URL
  useEffect(() => {
    const token = sessionStorage.getItem("mfaToken");
    if (!token) {
      // No token found, redirect back to login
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
        throw new Error(data.detail || data.message || "Verification failed");
      }

      const data = await res.json();
      // Issue #20: Clear MFA token from sessionStorage after successful login
      sessionStorage.removeItem("mfaToken");
      authActions.setSession(data.user, data.accessToken, csrfToken ?? undefined);
      router.push("/");
    } catch (err: unknown) {
      setError((err as Error).message || "Verification failed");
      setLoading(false); // Only set to false on error, if success we are redirecting
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    executeLogin(code, recoveryCode, useRecovery);
  }

  function handleCodeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const newCode = e.target.value;
    setCode(newCode);
    if (newCode.length === 6) {
      executeLogin(newCode, recoveryCode, useRecovery);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-cool">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-card p-8">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-primary">Two-Factor Authentication</h1>
            <p className="text-text-muted mt-2 text-sm">Enter your verification code</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-error text-sm rounded-lg px-4 py-3 mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {useRecovery ? (
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1">Recovery Code</label>
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                  placeholder="Enter recovery code"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1">Authentication Code</label>
                <input
                  type="text"
                  value={code}
                  onChange={handleCodeChange}
                  required
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors text-center text-2xl tracking-widest"
                  placeholder="000000"
                  maxLength={6}
                  autoFocus
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary-light transition-colors disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify"}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => { setUseRecovery(!useRecovery); setError(""); setCode(""); }}
              className="text-sm text-primary hover:underline"
            >
              {useRecovery ? "Use authentication code instead" : "Use a recovery code"}
            </button>
            
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="text-sm text-text-muted hover:text-text-primary"
            >
              Back to login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
