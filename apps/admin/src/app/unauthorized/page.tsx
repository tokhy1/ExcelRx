"use client";

import Link from "next/link";
import { authActions } from "@/lib/auth-store";
import { useRouter } from "next/navigation";
import { getApiUrl } from "@/lib/api-client";
import {
  ShieldAlert,
  ArrowLeft,
  LogOut,
  Mail,
} from "lucide-react";

export default function UnauthorizedPage() {
  const router = useRouter();

  async function handleLogout() {
    try {
      await fetch(`${getApiUrl()}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (_e) {
      void _e;
    }
    authActions.clearAuth();
    router.push("/login");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 sm:p-6 relative overflow-hidden">
      {/* Background ambient blurs */}
      <div className="absolute -top-40 -right-40 size-96 rounded-full bg-rose-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 size-96 rounded-full bg-accent-brand/10 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fade-in text-center">
        <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-xl space-y-6">
          <div className="inline-flex size-16 items-center justify-center rounded-3xl bg-rose-50 text-rose-600 border border-rose-100 shadow-xs">
            <ShieldAlert className="size-8" />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-mono font-extrabold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
              HTTP 403 · RESTRICTED ACCESS
            </span>
            <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
              Clinical Portal Access Denied
            </h1>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Your account lacks the necessary RBAC permissions (SuperAdmin, Admin, Doctor, or Pharmacist) to view this administrative interface.
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <Link
              href="/login"
              className="w-full py-2.5 px-4 rounded-xl bg-primary-brand text-surface-brand text-xs font-bold hover:bg-accent-brand hover:text-ink-primary transition-all shadow-xs inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="size-3.5" />
              <span>Return to Sign In</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-ink-secondary text-xs font-bold hover:bg-slate-200 transition-all inline-flex items-center justify-center gap-2"
            >
              <LogOut className="size-3.5" />
              <span>Sign Out Current Session</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 text-[11px] text-ink-muted flex items-center justify-center gap-1.5">
            <Mail className="size-3 text-accent-brand" />
            <span>Need clinical access? Contact your clinical lead or administrator.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
