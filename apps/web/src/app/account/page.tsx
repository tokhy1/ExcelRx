"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth, authActions } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";
import { AuthGuard } from "@/components/auth-guard";
import { ApiError } from "@/lib/api-client";
import { NotificationPreferences } from "@/components/notification-preferences";

interface Session {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  isCurrent: boolean;
}

export default function AccountPage() {
  return (
    <AuthGuard>
      <AccountContent />
    </AuthGuard>
  );
}

function AccountContent() {
  const { user, accessToken } = useAuth();
  const [activeTab, setActiveTab] = useState<"profile" | "security" | "privacy">("profile");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const data = await apiFetch<{ sessions: Session[] }>("/auth/sessions");
      setSessions(data.sessions || []);
    } catch { /* sessions may not be available */ }
    setLoadingSessions(false);
  }, []);

  useEffect(() => {
    if (activeTab === "security") loadSessions();
  }, [activeTab, loadSessions]);

  const handleLogout = async () => {
    try { await apiFetch("/auth/logout", { method: "POST" }); } catch {}
    authActions.clearAuth();
    window.location.href = "/login";
  };

  const handleLogoutAll = async () => {
    try { await apiFetch("/auth/logout-all", { method: "POST" }); } catch {}
    authActions.clearAuth();
    window.location.href = "/login";
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await apiFetch(`/auth/sessions/${sessionId}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch {}
  };

  if (!user) return null;

  return (
    <div className="min-h-[80vh] bg-surface-warm">
      {/* Top bar with user greeting */}
      <div className="bg-white border-b border-gray-100">
        <div className="container-page py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="text-xl font-bold text-primary">
                  {user.firstName?.charAt(0)}{user.lastName?.charAt(0)}
                </span>
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-text-primary">
                  {user.firstName} {user.lastName}
                </h1>
                <p className="text-sm text-text-secondary">{user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/consultations" className="btn-outline text-sm py-2 px-4">
                My Consultations
              </Link>
              <button onClick={handleLogout} className="btn-outline text-sm py-2 px-4">
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tab navigation */}
      <div className="border-b border-gray-100 bg-white">
        <div className="container-page">
          <nav className="flex gap-0">
            {(["profile", "security", "privacy"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab
                    ? "border-primary text-primary"
                    : "border-transparent text-text-secondary hover:text-text-primary"
                }`}
              >
                {tab === "profile" ? "Profile" : "Security & Sessions"}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="container-page py-8">
        {activeTab === "profile" && <ProfileTab user={user} />}
        {activeTab === "security" && (
          <SecurityTab
            sessions={sessions}
            loadingSessions={loadingSessions}
            onRevokeSession={handleRevokeSession}
            onLogoutAll={handleLogoutAll}
          />
        )}
        {activeTab === "privacy" && <PrivacyTab />}
      </div>
    </div>
  );
}

/* ── Profile Tab ── */
function ProfileTab({ user }: { user: NonNullable<ReturnType<typeof useAuth>["user"]> }) {
  return (
    <div className="grid gap-6 max-w-2xl">
      {/* User info card */}
      <div className="bg-white rounded-2xl shadow-card p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-4">Personal Information</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InfoItem label="First name" value={user.firstName} />
          <InfoItem label="Last name" value={user.lastName} />
          <InfoItem label="Email" value={user.email}>
            {user.emailVerified ? (
              <span className="inline-flex items-center gap-1 ml-2 px-1.5 py-0.5 rounded-full bg-success/10 text-xs font-medium text-success">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 ml-2 px-1.5 py-0.5 rounded-full bg-warning/10 text-xs font-medium text-warning">Unverified</span>
            )}
          </InfoItem>
          <InfoItem label="Phone" value={user.phone ?? "—"} />
          <InfoItem label="Roles" value={user.roles?.join(", ")} />
        </dl>
      </div>

      {/* Change password */}
      <ChangePasswordForm />

      {/* Notification preferences */}
      <NotificationPreferences />
    </div>
  );
}

function InfoItem({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">{label}</dt>
      <dd className="text-sm text-text-primary font-medium flex items-center">{value}{children}</dd>
    </div>
  );
}

/* ── Change Password ── */
function ChangePasswordForm() {
  const [current, setCurrent] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPass !== confirm) { setError("Passwords do not match"); return; }
    if (newPass.length < 8) { setError("Password must be at least 8 characters"); return; }
    if (!/[A-Z]/.test(newPass) || !/[a-z]/.test(newPass) || !/[0-9]/.test(newPass) || !/[^A-Za-z0-9]/.test(newPass)) {
      setError("Password must contain uppercase, lowercase, a number, and a special character"); return;
    }

    setLoading(true);
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: current, newPassword: newPass }),
      });
      setSuccess("Password changed successfully. All other sessions have been invalidated.");
      setCurrent("");
      setNewPass("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to change password.");
    } finally { setLoading(false); }
  };

  return (
    <div className="bg-white rounded-2xl shadow-card p-6">
      <h2 className="font-display text-lg font-bold text-text-primary mb-4">Change Password</h2>
      {success && (
        <div className="p-3 bg-success/10 border border-success/20 rounded-xl text-sm text-success mb-4">{success}</div>
      )}
      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1.5">Current password</label>
          <input type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} className="input-field" autoComplete="current-password" />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1.5">New password</label>
          <input type="password" required value={newPass} onChange={(e) => setNewPass(e.target.value)} className="input-field" placeholder="Min 8 chars, A-Z, a-z, 0-9, !@#" autoComplete="new-password" />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1.5">Confirm new password</label>
          <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input-field" autoComplete="new-password" />
        </div>
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? "Changing..." : "Change Password"}
        </button>
      </form>
    </div>
  );
}

/* ── Security Tab (MFA + Sessions) ── */
function SecurityTab({
  sessions,
  loadingSessions,
  onRevokeSession,
  onLogoutAll,
}: {
  sessions: Session[];
  loadingSessions: boolean;
  onRevokeSession: (id: string) => void;
  onLogoutAll: () => void;
}) {
  return (
    <div className="grid gap-6 max-w-2xl">
      <MfaSection />
      <SessionList
        sessions={sessions}
        loading={loadingSessions}
        onRevoke={onRevokeSession}
        onLogoutAll={onLogoutAll}
      />
    </div>
  );
}

/* ── MFA Section ── */
function MfaSection() {
  const { user } = useAuth();
  const [status, setStatus] = useState<"idle" | "setup" | "regenerate">("idle");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [regenerateCode, setRegenerateCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [recoveryCodesLabel, setRecoveryCodesLabel] = useState("");
  const [remainingCodes, setRemainingCodes] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Re-fetch user profile to update mfaEnabled in the auth store + UI
  const refreshUser = async () => {
    try {
      const updatedUser = await apiFetch<any>("/auth/me");
      const store = authActions.getState();
      if (store.accessToken) {
        authActions.setSession(updatedUser, store.accessToken, store.csrfToken ?? undefined);
      }
    } catch {}
  };

  // Fetch remaining (unused) recovery code count when MFA is enabled
  const fetchRemainingCodes = async () => {
    try {
      const data = await apiFetch<{ remainingCodes: number }>("/auth/mfa/recovery-codes/count");
      setRemainingCodes(data.remainingCodes);
    } catch {
      // Endpoint may not exist yet — silently ignore
      setRemainingCodes(null);
    }
  };

  // Fetch count on mount when MFA is enabled
  useEffect(() => {
    if (user?.mfaEnabled) {
      fetchRemainingCodes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.mfaEnabled]);

  const handleSetup = async () => {
    setError("");
    setSuccess("");
    try {
      const data = await apiFetch<{ otpauthUrl: string }>("/auth/mfa/setup", { method: "POST" });
      const url = data.otpauthUrl;
      setOtpauthUrl(url);
      const match = url.match(/secret=([^&]+)/);
      setSecret(match?.[1] ? decodeURIComponent(match[1]) : "");
      setStatus("setup");
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to setup MFA.");
    }
  };

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const data = await apiFetch<{ message: string; recoveryCodes?: string[] }>("/auth/mfa/enable", {
        method: "POST",
        body: JSON.stringify({ totpCode }),
      });
      if (data.recoveryCodes) {
        setRecoveryCodes(data.recoveryCodes);
        setRecoveryCodesLabel("Your new recovery codes — store these safely:");
      }
      setStatus("idle");
      setSuccess("MFA enabled successfully. Save your recovery codes below.");
      setTotpCode("");
      await refreshUser();
      setRemainingCodes(10);
    } catch (err: unknown) {
      setError((err as Error).message || "Invalid TOTP code.");
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await apiFetch("/auth/mfa/disable", {
        method: "POST",
        body: JSON.stringify({ totpCode: disableCode }),
      });
      setSuccess("MFA disabled successfully.");
      setDisableCode("");
      setRecoveryCodes([]);
      setRemainingCodes(null);
      await refreshUser();
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to disable MFA.");
    }
  };

  const handleRegenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const data = await apiFetch<{ recoveryCodes: string[] }>("/auth/mfa/recovery-codes/regenerate", {
        method: "POST",
        body: JSON.stringify({ totpCode: regenerateCode }),
      });
      setRecoveryCodes(data.recoveryCodes);
      setRecoveryCodesLabel("Your new recovery codes — all previous codes are now invalid:");
      setSuccess("Recovery codes regenerated successfully. Store the new codes safely.");
      setRegenerateCode("");
      setStatus("idle");
      setRemainingCodes(10);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to regenerate recovery codes.");
    }
  };

  const handleCancel = () => {
    setStatus("idle");
    setOtpauthUrl("");
    setSecret("");
    setTotpCode("");
    setRegenerateCode("");
    setError("");
  };

  const qrCodeUrl = otpauthUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(otpauthUrl)}`
    : "";

  return (
    <div className="bg-white rounded-2xl shadow-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-bold text-text-primary">Two-Factor Authentication</h2>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          user?.mfaEnabled
            ? "bg-success/10 text-success"
            : "bg-text-muted/10 text-text-muted"
        }`}>
          {user?.mfaEnabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      {error && <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>}
      {success && <div className="p-3 bg-success/10 border border-success/20 rounded-xl text-sm text-success mb-4">{success}</div>}

      {/* Recovery code count warning */}
      {user?.mfaEnabled && remainingCodes !== null && remainingCodes <= 3 && recoveryCodes.length === 0 && (
        <div className="p-3 bg-warning/10 border border-warning/20 rounded-xl text-sm text-warning mb-4 flex items-start gap-2">
          <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>
            {remainingCodes === 0
              ? "All recovery codes have been used. Regenerate your codes immediately to avoid being locked out."
              : `Only ${remainingCodes} recovery code${remainingCodes === 1 ? "" : "s"} remaining. Consider regenerating soon.`}
          </span>
        </div>
      )}

      {/* New / regenerated codes display */}
      {recoveryCodes.length > 0 && (
        <div className="p-4 bg-warning/5 border border-warning/20 rounded-xl mb-4">
          <p className="text-sm font-medium text-text-primary mb-2">{recoveryCodesLabel}</p>
          <div className="grid grid-cols-2 gap-1">
            {recoveryCodes.map((code, i) => (
              <code key={i} className="text-xs bg-white px-2 py-1 rounded border font-mono">{code}</code>
            ))}
          </div>
          <p className="text-xs text-text-muted mt-2">Each code can only be used once. These will not be shown again.</p>
        </div>
      )}

      {/* Idle state — main controls */}
      {status === "idle" && (
        <div className="space-y-4">
          {!user?.mfaEnabled ? (
            <button onClick={handleSetup} className="btn-primary">
              Enable 2FA
            </button>
          ) : (
            <div className="space-y-4">
              {/* Disable MFA */}
              <div>
                <p className="text-sm text-text-secondary mb-3">Enter your authenticator app code to disable 2FA:</p>
                <form onSubmit={handleDisable} className="flex gap-3">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    pattern="[0-9]{6}"
                    placeholder="000000"
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value)}
                    className="input-field w-28 text-center text-lg tracking-[0.3em]"
                  />
                  <button type="submit" className="btn-outline text-sm">Disable</button>
                </form>
              </div>

              {/* Regenerate recovery codes */}
              <div className="pt-3 border-t border-gray-100">
                <p className="text-sm text-text-secondary mb-1">Lost or used your recovery codes?</p>
                <button
                  type="button"
                  onClick={() => { setStatus("regenerate"); setError(""); setSuccess(""); }}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Regenerate recovery codes →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Setup state — scan QR + verify first code */}
      {status === "setup" && (
        <div className="space-y-4">
          {qrCodeUrl && (
            <div className="text-center">
              <p className="text-sm text-text-secondary mb-2">Scan this QR code with your authenticator app:</p>
              <img src={qrCodeUrl} alt="MFA QR Code" className="mx-auto w-48 h-48 border rounded-xl" />
            </div>
          )}
          {secret && (
            <p className="text-xs text-text-muted text-center">
              Or enter manually: <code className="select-all bg-surface-warm px-2 py-0.5 rounded font-mono">{secret}</code>
            </p>
          )}
          <form onSubmit={handleEnable} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Enter verification code</label>
              <input
                type="text"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="input-field w-28 text-center text-lg tracking-[0.3em]"
              />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary">Verify &amp; Enable</button>
              <button type="button" onClick={handleCancel} className="btn-outline text-sm">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Regenerate state — confirm with TOTP before issuing new codes */}
      {status === "regenerate" && (
        <div className="space-y-4">
          <div className="p-3 bg-warning/10 border border-warning/20 rounded-xl text-sm text-warning">
            Regenerating will permanently invalidate all existing recovery codes (used and unused).
            Make sure you have your authenticator app available.
          </div>
          <form onSubmit={handleRegenerate} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                Confirm with your authenticator code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                placeholder="000000"
                value={regenerateCode}
                onChange={(e) => setRegenerateCode(e.target.value)}
                className="input-field w-28 text-center text-lg tracking-[0.3em]"
              />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary">Regenerate Codes</button>
              <button type="button" onClick={handleCancel} className="btn-outline text-sm">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ── Privacy & Data (GDPR / DSAR) ── */
function PrivacyTab() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState<"export" | "delete" | "">("");

  const handleDownload = async () => {
    setLoading("export");
    setMessage("");
    setError("");
    try {
      const data = await apiFetch<any>("/users/me/data-export");
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `excelrx-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMessage("Your personal data has been downloaded as a JSON file.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to download your data.");
    } finally {
      setLoading("");
    }
  };

  const handleDeleteRequest = async () => {
    if (
      !window.confirm(
        "Request permanent deletion of your account and personal data? This cannot be undone, and our pharmacy team will review the request before acting.",
      )
    ) {
      return;
    }
    setLoading("delete");
    setMessage("");
    setError("");
    try {
      await apiFetch("/users/me/dsar", {
        method: "POST",
        body: JSON.stringify({ type: "erasure" }),
      });
      setMessage(
        "Your deletion request has been submitted. Our team will process it within 30 days, as required by GDPR.",
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit your request.");
    } finally {
      setLoading("");
    }
  };

  return (
    <div className="grid gap-6 max-w-2xl">
      <div className="bg-white rounded-2xl shadow-card p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-1">Your Data &amp; Privacy</h2>
        <p className="text-sm text-text-secondary mb-4">
          Under UK GDPR you can access the personal data we hold about you and request its
          deletion. You can also review our{" "}
          <Link href="/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link> and{" "}
          <Link href="/cookie-policy" className="text-primary hover:underline">Cookie Policy</Link>.
        </p>
        {message && (
          <div className="p-3 bg-success/10 border border-success/20 rounded-xl text-sm text-success mb-4">{message}</div>
        )}
        {error && (
          <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error mb-4">{error}</div>
        )}

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-surface-warm rounded-xl">
            <div>
              <p className="text-sm font-medium text-text-primary">Download my data</p>
              <p className="text-xs text-text-muted">Get a copy of all personal data we hold about you.</p>
            </div>
            <button onClick={handleDownload} disabled={loading === "export"} className="btn-outline text-sm py-2 px-4 shrink-0">
              {loading === "export" ? "Preparing..." : "Download"}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-surface-warm rounded-xl">
            <div>
              <p className="text-sm font-medium text-text-primary">Request account deletion</p>
              <p className="text-xs text-text-muted">Ask us to erase your account and personal data.</p>
            </div>
            <button onClick={handleDeleteRequest} disabled={loading === "delete"} className="btn-outline text-sm py-2 px-4 shrink-0 text-error border-error/30 hover:bg-error/5">
              {loading === "delete" ? "Submitting..." : "Request deletion"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Sessions List ── */
function SessionList({
  sessions,
  loading,
  onRevoke,
  onLogoutAll,
}: {
  sessions: Session[];
  loading: boolean;
  onRevoke: (id: string) => void;
  onLogoutAll: () => void;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-bold text-text-primary">Active Sessions</h2>
        {sessions.length > 0 && (
          <button onClick={onLogoutAll} className="text-sm text-error font-medium hover:underline">
            Sign out everywhere
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-3 py-4">
          <div className="w-5 h-5 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
          <span className="text-sm text-text-muted">Loading sessions...</span>
        </div>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-text-muted">No sessions found.</p>
      ) : (
        <ul className="space-y-3">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center justify-between p-3 bg-surface-warm rounded-xl">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-text-primary">
                    {s.userAgent ? s.userAgent.slice(0, 60) + (s.userAgent.length > 60 ? "..." : "") : "Unknown device"}
                  </span>
                  {s.isCurrent && (
                    <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-xs font-medium text-primary">Current</span>
                  )}
                </div>
                <p className="text-xs text-text-muted mt-0.5">
                  {s.ipAddress ?? "Unknown IP"} · {new Date(s.createdAt).toLocaleString()}
                </p>
              </div>
              {!s.isCurrent && (
                <button
                  onClick={() => onRevoke(s.id)}
                  className="text-xs text-error font-medium hover:underline px-2"
                >
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
