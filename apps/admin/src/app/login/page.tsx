"use client";

import { useState, useEffect, FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getPublicMediaUrl } from "@excelrx/storage/client";
import { getApiUrl, fetchCsrfToken } from "@/lib/api-client";
import { authActions, useAuth } from "@/lib/auth-store";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

export default function LoginPage() {
  const { user, status } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Auto-redirect if already authenticated
  useEffect(() => {
    if (status === "authenticated" && user) {
      const isStaff = (user.roles || []).some((r: string) =>
        ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"].includes(r),
      );

      if (!user.emailVerified) {
        router.push("/verify-email");
      } else if (user.mustChangePassword) {
        router.push("/change-password");
      } else if (isStaff && !user.mfaEnabled) {
        router.push("/setup-mfa");
      } else {
        router.push("/");
      }
    }
  }, [status, user, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const csrfToken = await fetchCsrfToken();

      const res = await fetch(`${getApiUrl()}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ email, password, metadata: { device: "admin-panel" } }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || data.message || "Invalid email or password");
      }

      const data = await res.json();

      if (data.mfaRequired) {
        sessionStorage.setItem("mfaToken", data.mfaToken);
        router.push("/login/mfa");
        return;
      }

      authActions.setSession(data.user, data.accessToken, csrfToken ?? undefined);

      // Monotonic Router Logic for Onboarding
      const isStaff = (data.user?.roles || []).some((r: string) =>
        ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"].includes(r),
      );

      if (!data.user?.emailVerified) {
        router.push("/verify-email");
      } else if (data.user?.mustChangePassword) {
        router.push("/change-password");
      } else if (isStaff && !data.user?.mfaEnabled) {
        router.push("/setup-mfa");
      } else {
        router.push("/");
      }
    } catch (err: unknown) {
      setError((err as Error).message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 sm:p-6 relative overflow-hidden">
      {/* Background ambient gradient blurs */}
      <div className="absolute -top-40 -right-40 size-96 rounded-full bg-accent-brand/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 size-96 rounded-full bg-mint/15 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fade-in">
        {/* Brand Card */}
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xl space-y-8">
          {/* Logo & Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center">
              <Image
                src="/logos/logo-mark.svg"
                alt="ExcelRx"
                width={56}
                height={56}
                className="size-14 object-contain"
                priority
              />
            </div>
            <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
              ExcelRx Clinical Admin
            </h1>
            <p className="text-xs text-ink-muted">
              Secure clinician & staff access portal
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="flex items-center gap-2.5 p-4 rounded-2xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 animate-slide-up">
              <AlertCircle className="size-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-bold text-ink-muted uppercase mb-1.5">
                Staff Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
                  placeholder="name@excelrx.co.uk"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-bold text-ink-muted uppercase">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-bold text-accent-brand hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-ink-muted pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:bg-surface-light focus:border-accent-brand focus:outline-none transition-all"
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary p-1"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center pt-1">
              <input
                id="remember_me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-accent-brand focus:ring-accent-brand"
              />
              <label htmlFor="remember_me" className="ml-2 block text-xs font-semibold text-ink-secondary cursor-pointer">
                Keep session active on this device
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
            >
              <span>{loading ? "Authenticating credentials..." : "Sign In to Admin Portal"}</span>
              <ArrowRight className="size-4" />
            </button>
          </form>

          {/* Footer security text */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-muted">
            <ShieldCheck className="size-3.5 text-accent-brand shrink-0" />
            <span>Authorized clinical personnel only. All access is logged and audited.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
