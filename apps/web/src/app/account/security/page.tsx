"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth, authActions } from "@/lib/auth-store";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@excelrx/ui";
import { Shield, Lock, Smartphone, CheckCircle2, AlertCircle, Laptop, Globe, Trash2 } from "lucide-react";

interface Session {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  isCurrent: boolean;
}

export default function SecurityPage() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");
  const [passwordErr, setPasswordErr] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const data = await apiFetch<{ sessions: Session[] }>("/auth/sessions");
      setSessions(data.sessions || []);
    } catch {
      // ignore
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg("");
    setPasswordErr("");

    if (newPassword !== confirmPassword) {
      setPasswordErr("New passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordErr("Password must be at least 8 characters long.");
      return;
    }

    setPasswordLoading(true);
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPasswordMsg("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      setPasswordErr((err as Error).message || "Failed to update password.");
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await apiFetch(`/auth/sessions/${sessionId}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch {
      // ignore
    }
  };

  const handleLogoutAll = async () => {
    try {
      await apiFetch("/auth/logout-all", { method: "POST" });
    } catch (_e) {
      void _e;
    }
    authActions.clearAuth();
    window.location.href = "/login";
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 shadow-sm">
        <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-brand">
          Security &amp; Authentication
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary mt-1">
          Account Security
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Protect your patient portal, prescriptions, and medical records with two-factor authentication and strong credentials.
        </p>
      </div>

      {/* Password Change Form */}
      <form onSubmit={handlePasswordChange} className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-6">
        <h2 className="text-lg font-extrabold text-ink-primary pb-4 border-b border-slate-100">
          Change Password
        </h2>

        {passwordMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-700 font-semibold flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{passwordMsg}</span>
          </div>
        )}

        {passwordErr && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{passwordErr}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
            Current Password
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
            placeholder="Enter current password"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
              placeholder="Min 8 characters"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold text-ink-primary mb-1.5 uppercase tracking-wider">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-surface-brand px-4 py-3 text-sm text-ink-primary focus:border-accent-brand focus:outline-none"
              placeholder="Repeat new password"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <Button type="submit" variant="primary" size="lg" disabled={passwordLoading}>
            {passwordLoading ? "Updating..." : "Update Password"}
          </Button>
        </div>
      </form>

      {/* Two-Factor Authentication Box */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-extrabold text-ink-primary">Two-Factor Authentication (2FA)</h2>
            <p className="text-xs text-ink-muted mt-0.5">Protect your medical data with an authenticator app (TOTP)</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-ink-muted text-xs font-bold">
            Recommended
          </span>
        </div>

        <p className="text-sm text-ink-secondary leading-relaxed">
          Adding two-factor authentication requires you to enter a 6-digit code from Google Authenticator, Authy, or 1Password when signing in on a new device.
        </p>

        <div className="pt-2">
          <Button type="button" variant="outline" size="md">
            <Smartphone className="size-4 mr-2" />
            <span>Configure Authenticator App</span>
          </Button>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-extrabold text-ink-primary">Active Sessions</h2>
            <p className="text-xs text-ink-muted mt-0.5">Devices currently signed into your account</p>
          </div>
          {sessions.length > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogoutAll}
              className="text-red-600 border-red-200 hover:bg-red-50"
            >
              Sign out all devices
            </Button>
          )}
        </div>

        {loadingSessions ? (
          <p className="text-xs text-ink-muted">Loading session logs...</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <div key={s.id} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Laptop className="size-5 text-ink-muted shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-extrabold text-ink-primary truncate max-w-xs">
                        {s.userAgent || "Web Browser"}
                      </p>
                      {s.isCurrent && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                          Current Device
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">
                      IP: {s.ipAddress || "Unknown"} &bull; Signed in: {new Date(s.createdAt).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                </div>

                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id)}
                    className="text-xs font-bold text-red-500 hover:text-red-700 p-2"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
