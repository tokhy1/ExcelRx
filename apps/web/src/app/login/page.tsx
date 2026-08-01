"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.mfaRequired) {
          setError("MFA verification required. This demo doesn't have the MFA verification UI yet.");
        } else {
          router.push("/");
        }
      } else {
        const msg = data.detail || data.message || "Invalid email or password";
        if (msg.includes("verify your email")) {
          setError("Please verify your email first. Check MailHog at localhost:8025 for the verification link.");
        } else {
          setError(msg);
        }
      }
    } catch {
      setError("Network error. Is the API running on port 4000?");
    } finally {
      setLoading(false);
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
          {error && (
            <div className="p-3 bg-error/10 border border-error/20 rounded-xl text-sm text-error">{error}</div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-primary mb-1.5">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text-primary mb-1.5">Password</label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="Enter your password"
              autoComplete="current-password"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input type="checkbox" className="rounded border-gray-300 text-primary focus:ring-primary" />
              Remember me
            </label>
            <Link href="/forgot-password" className="text-sm font-medium text-primary hover:text-primary-light">
              Forgot password?
            </Link>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? "Signing in..." : "Sign In"}
          </button>

          <p className="text-center text-sm text-text-secondary">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium text-primary hover:text-primary-light">
              Create account
            </Link>
          </p>
        </form>

        <div className="mt-4 p-3 bg-primary/5 rounded-xl text-xs text-text-secondary">
          <p className="font-medium text-text-primary mb-1">Demo info:</p>
          <p>1. Register first at <Link href="/register" className="text-primary underline">/register</Link></p>
          <p>2. Verify email via MailHog at <a href="http://localhost:8025" target="_blank" className="text-primary underline">localhost:8025</a></p>
          <p>3. Then login here with your credentials</p>
        </div>
      </div>
    </div>
  );
}