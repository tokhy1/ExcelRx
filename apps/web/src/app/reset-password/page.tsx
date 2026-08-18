"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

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
    if (!token) { setError("Invalid or missing reset token. Please request a new password reset link."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match"); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters"); return; }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setError("Password must contain uppercase, lowercase, a number, and a special character"); return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token, password }),
      });
      if (res.ok) { setSuccess(true); } else {
        const data = await res.json().catch(() => ({}));
        setError(data.detail || data.message || "Reset failed. The link may have expired.");
      }
    } catch { setError("Network error. Is the API running?"); } finally { setLoading(false); }
  };

  if (success) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
        <div className="w-full max-w-md mx-4 text-center">
          <div className="bg-white rounded-2xl shadow-card p-8">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
            </div>
            <h2 className="font-display text-xl font-bold text-text-primary mb-2">Password reset</h2>
            <p className="text-text-secondary mb-6">Your password has been updated. You can now log in with your new password.</p>
            <Link href="/login" className="btn-primary inline-flex">Go to Login</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
      <div className="w-full max-w-md mx-4">
        <div className="text-center mb-8">
          <h1 className="font-display text-display-sm font-bold text-text-primary mb-2">Set new password</h1>
          <p className="text-text-secondary">Choose a strong password for your account</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-card p-6 sm:p-8 space-y-5">
          {!token && <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error">No reset token found in the URL. Please use the link from your email.</div>}
          {error && <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error">{error}</div>}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text-primary mb-1.5">New password</label>
            <input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" placeholder="Min 8 chars, with A-Z, a-z, 0-9, !@#" autoComplete="new-password" />
            <p className="text-xs text-text-muted mt-1">At least 8 characters with uppercase, lowercase, a number, and a special character.</p>
          </div>
          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-text-primary mb-1.5">Confirm password</label>
            <input id="confirmPassword" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input-field" placeholder="Repeat your password" autoComplete="new-password" />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">{loading ? "Resetting..." : "Reset Password"}</button>
          <p className="text-center text-sm text-text-secondary"><Link href="/login" className="font-medium text-primary hover:text-primary-light">Back to login</Link></p>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] flex items-center justify-center bg-surface-warm"><div className="text-text-secondary">Loading...</div></div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
