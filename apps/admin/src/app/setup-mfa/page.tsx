"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { getApiUrl, fetchCsrfToken } from "@/lib/api-client";
import { useAuth, authActions } from "@/lib/auth-store";
import {
  ShieldCheck,
  QrCode,
  Copy,
  Check,
  Download,
  Key,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  ShieldAlert,
  Smartphone,
  Lock,
} from "lucide-react";

export default function SetupMfaPage() {
  const router = useRouter();
  const { user, status, accessToken, csrfToken } = useAuth();

  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [totpCode, setTotpCode] = useState("");

  const [loadingSetup, setLoadingSetup] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);

  // Recovery codes stage after successful enable
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [confirmedBackup, setConfirmedBackup] = useState(false);

  // Monotonic Guard Checks
  useEffect(() => {
    if (status === "guest") {
      router.push("/login");
    } else if (status === "authenticated" && user) {
      if (!user.emailVerified) {
        router.push("/verify-email");
      } else if (user.mustChangePassword) {
        router.push("/change-password");
      } else if (user.mfaEnabled && recoveryCodes.length === 0) {
        router.push("/");
      }
    }
  }, [status, user, recoveryCodes, router]);

  // Request MFA Setup on mount
  useEffect(() => {
    let cancelled = false;

    async function initMfaSetup() {
      if (status !== "authenticated" || !user) return;
      if (!user.emailVerified || user.mustChangePassword || user.mfaEnabled) return;

      try {
        setLoadingSetup(true);
        setError("");

        const store = authActions.getState();
        const activeToken = accessToken || store.accessToken;
        const activeCsrf = csrfToken || store.csrfToken || (await fetchCsrfToken());

        const res = await fetch(`${getApiUrl()}/auth/mfa/setup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
            ...(activeCsrf ? { "X-CSRF-Token": activeCsrf } : {}),
          },
          credentials: "include",
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          const errMsg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
          throw new Error(errMsg || data.detail || "Failed to initialize MFA setup");
        }

        const data = await res.json();
        if (cancelled) return;

        setOtpauthUrl(data.otpauthUrl);

        // Extract secret key from otpauth://totp/...?secret=...
        try {
          const parsed = new URL(data.otpauthUrl);
          const secret = parsed.searchParams.get("secret") || "";
          setSecretKey(secret);
        } catch {
          setSecretKey("");
        }

        // Generate QR code data URL
        const dataUrl = await QRCode.toDataURL(data.otpauthUrl, {
          width: 256,
          margin: 2,
          color: {
            dark: "#0f172a",
            light: "#ffffff",
          },
        });
        if (cancelled) return;
        setQrDataUrl(dataUrl);
      } catch (err: unknown) {
        if (!cancelled) {
          setError((err as Error).message || "Could not generate MFA setup QR code");
        }
      } finally {
        if (!cancelled) setLoadingSetup(false);
      }
    }

    initMfaSetup();

    return () => {
      cancelled = true;
    };
  }, [status, user, accessToken, csrfToken]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    const cleanCode = totpCode.replace(/\s+/g, "");
    if (cleanCode.length !== 6) {
      setError("Please enter the full 6-digit code from your authenticator app.");
      return;
    }

    setError("");
    setVerifying(true);

    try {
      const store = authActions.getState();
      const activeToken = accessToken || store.accessToken;
      const activeCsrf = csrfToken || store.csrfToken || (await fetchCsrfToken());

      const res = await fetch(`${getApiUrl()}/auth/mfa/enable`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
          ...(activeCsrf ? { "X-CSRF-Token": activeCsrf } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ totpCode: cleanCode }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const errMsg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
        throw new Error(errMsg || data.detail || "Invalid TOTP verification code");
      }

      const data = await res.json();
      setRecoveryCodes(data.recoveryCodes || []);

      // Update session state
      const currentStore = authActions.getState();
      if (currentStore.user) {
        authActions.setSession(
          { ...currentStore.user, mfaEnabled: true },
          activeToken || "",
          activeCsrf || undefined,
        );
      }
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to verify authenticator code");
    } finally {
      setVerifying(false);
    }
  }

  function handleCopyKey() {
    if (!secretKey) return;
    navigator.clipboard.writeText(secretKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  }

  function handleCopyAllCodes() {
    if (recoveryCodes.length === 0) return;
    const text = recoveryCodes.join("\n");
    navigator.clipboard.writeText(text);
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  }

  function handleDownloadCodes() {
    if (recoveryCodes.length === 0) return;
    const content = `EXCELRX CLINICAL ADMIN - MFA RECOVERY CODES\nAccount: ${user?.email || "Staff"}\nGenerated: ${new Date().toISOString()}\n\nEach recovery code can only be used once:\n\n` +
      recoveryCodes.map((code, idx) => `${idx + 1}. ${code}`).join("\n") +
      `\n\nKeep these codes in a secure password manager or encrypted vault.`;

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `excelrx-mfa-recovery-codes-${user?.email || "staff"}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleCompleteOnboarding() {
    router.push("/");
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-brand p-4">
        <div className="text-center p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-xl max-w-sm w-full mx-auto animate-fade-in">
          <div className="w-12 h-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto mb-4" />
          <h2 className="text-base font-extrabold text-ink-primary">ExcelRx Security Setup</h2>
          <p className="text-xs text-ink-muted mt-1">Loading multi-factor authentication...</p>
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
              <Sparkles className="size-3.5" />
              {recoveryCodes.length > 0 ? "Step 4 of 4: Backup Recovery Codes" : "Step 3 of 4: Enable TOTP MFA"}
            </span>
            <span>Security Onboarding</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-2 rounded-full bg-emerald-500" />
            <div className="h-2 rounded-full bg-emerald-500" />
            <div className={`h-2 rounded-full ${recoveryCodes.length > 0 ? "bg-emerald-500" : "bg-accent-brand"}`} />
          </div>
          <div className="flex justify-between text-[11px] font-semibold text-ink-muted mt-2">
            <span className="text-emerald-600 font-bold">✓ 1. Verified</span>
            <span className="text-emerald-600 font-bold">✓ 2. Password Set</span>
            <span className={recoveryCodes.length > 0 ? "text-emerald-600 font-bold" : "text-accent-brand font-bold"}>
              {recoveryCodes.length > 0 ? "✓ 3. MFA Enabled" : "3. Enable MFA"}
            </span>
          </div>
        </div>

        {/* Stage 1: Setup & QR Code Scan */}
        {recoveryCodes.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xl space-y-8">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand shadow-md">
                <ShieldCheck className="size-7 text-accent-brand" />
              </div>
              <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
                Mandatory Two-Factor Authentication
              </h1>
              <p className="text-xs text-ink-muted max-w-md mx-auto">
                All clinical staff accounts must be protected with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, or Authy).
              </p>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 animate-slide-up">
                <AlertCircle className="size-4 text-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* QR Code Card */}
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col items-center justify-center text-center space-y-4">
              {loadingSetup ? (
                <div className="py-12 flex flex-col items-center gap-3">
                  <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin" />
                  <span className="text-xs text-ink-muted">Generating cryptographic TOTP key...</span>
                </div>
              ) : qrDataUrl ? (
                <>
                  <div className="p-3 bg-surface-light rounded-2xl shadow-sm border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrDataUrl} alt="TOTP QR Code" className="size-48 rounded-lg" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-ink-primary flex items-center justify-center gap-1.5">
                      <Smartphone className="size-3.5 text-accent-brand" />
                      Scan QR code with your authenticator app
                    </span>
                    <p className="text-[11px] text-ink-muted">
                      Or manually enter the secret key below
                    </p>
                  </div>

                  {secretKey && (
                    <div className="w-full max-w-sm flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-light border border-slate-200 text-xs">
                      <code className="font-mono font-bold text-ink-primary tracking-widest text-[11px] truncate">
                        {secretKey}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyKey}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                        title="Copy Secret Key"
                        aria-label="Copy Secret Key"
                      >
                        {copiedKey ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                      </button>
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Verification Code Form */}
            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label htmlFor="totpCode" className="block text-xs font-bold text-ink-muted uppercase mb-1.5">
                  Enter 6-Digit Authenticator Code
                </label>
                <div className="relative">
                  <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
                  <input
                    id="totpCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                    required
                    disabled={loadingSetup || verifying}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono tracking-widest font-bold text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all text-center sm:text-left"
                    placeholder="123456"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={verifying || loadingSetup || totpCode.trim().length !== 6}
                className="w-full py-3 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold shadow-md hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                {verifying ? (
                  <div className="size-4 rounded-full border-2 border-surface-brand/30 border-t-surface-brand animate-spin" />
                ) : (
                  <>
                    Verify &amp; Activate MFA
                    <ArrowRight className="size-4 text-accent-brand" />
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Stage 2: Recovery Codes */
          <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xl space-y-8 animate-slide-up">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="inline-flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-md">
                <CheckCircle2 className="size-7 text-emerald-600" />
              </div>
              <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
                MFA Successfully Activated!
              </h1>
              <p className="text-xs text-ink-muted max-w-md mx-auto">
                Save these 10 one-time recovery codes. If you ever lose access to your authenticator device, you can use these codes to regain access to the portal.
              </p>
            </div>

            {/* Recovery Codes Box */}
            <div className="p-6 rounded-2xl bg-slate-900 text-slate-100 space-y-4 shadow-inner">
              <div className="flex items-center justify-between text-xs font-bold pb-3 border-b border-slate-800 text-slate-400">
                <span className="uppercase tracking-wider">10 Single-Use Recovery Codes</span>
                <span className="text-emerald-400 font-mono">CONFIDENTIAL</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {recoveryCodes.map((code, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-lg bg-slate-800/80 border border-slate-700/60 font-mono text-xs font-semibold text-center tracking-widest text-emerald-300 select-all"
                  >
                    {code}
                  </div>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCopyAllCodes}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedCodes ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                  {copiedCodes ? "Copied All Codes" : "Copy All Codes"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCodes}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="size-3.5 text-accent-brand" />
                  Download (.txt)
                </button>
              </div>
            </div>

            {/* Confirmation Checkbox */}
            <label className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedBackup}
                onChange={(e) => setConfirmedBackup(e.target.checked)}
                className="mt-0.5 size-4 rounded text-accent-brand focus:ring-accent-brand"
              />
              <span className="font-semibold">
                I have securely copied or downloaded all 10 recovery codes and stored them in a safe place.
              </span>
            </label>

            {/* Final Enter Portal Button */}
            <button
              type="button"
              onClick={handleCompleteOnboarding}
              disabled={!confirmedBackup}
              className="w-full py-3.5 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold shadow-md hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              Enter Clinical Admin Portal
              <ArrowRight className="size-4 text-accent-brand" />
            </button>
          </div>
        )}

        {/* Security Footer Notice */}
        <div className="text-center text-[11px] text-ink-muted flex items-center justify-center gap-1.5">
          <ShieldAlert className="size-3.5 text-ink-muted" />
          <span>RFC 6238 Standard TOTP • AES-256-GCM Encrypted Secret Storage</span>
        </div>
      </div>
    </div>
  );
}
