"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { SafetyStrip, Button } from "@excelrx/ui";
import { CheckCircle2, AlertCircle, ArrowRight } from "lucide-react";

function VerifyEmailForm() {
  const params = useSearchParams();
  const token = params?.get("token") || "";
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No verification token found. Please use the link from your email.");
      return;
    }
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        if (res.ok) {
          setStatus("success");
          setMessage("Your email address has been verified. You can now access your patient account.");
        } else {
          const data = await res.json().catch(() => ({}));
          setStatus("error");
          setMessage(data.detail || data.message || "Verification failed. The token may have expired.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error. Please try again.");
      });
  }, [token]);

  return (
    <div className="w-full max-w-md mx-auto px-4 text-center">
      <div className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-10 shadow-sm">
        {status === "loading" && (
          <div className="space-y-4">
            <div className="size-16 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
            <h2 className="text-xl font-extrabold text-ink-primary">Verifying your email</h2>
            <p className="text-xs text-ink-secondary">Please wait while we validate your activation token...</p>
          </div>
        )}
        {status === "success" && (
          <div className="space-y-4">
            <div className="size-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="size-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-ink-primary">Email Verified!</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">{message}</p>
            <div className="pt-4">
              <Link
                href="/login"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary-brand py-3.5 px-6 text-sm font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-all"
              >
                <span>Continue to Sign In</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        )}
        {status === "error" && (
          <div className="space-y-4">
            <div className="size-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="size-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-ink-primary">Verification Failed</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">{message}</p>
            <div className="pt-4">
              <Link
                href="/register"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border-2 border-primary-brand/20 py-3.5 px-6 text-sm font-bold text-ink-primary hover:border-accent-brand hover:text-accent-brand transition-all"
              >
                <span>Return to Registration</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <>
      <section className="bg-surface-brand pt-40 pb-24 sm:pt-44 sm:pb-32 min-h-[75vh] flex items-center">
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center bg-surface-brand">
              <div className="text-center space-y-3">
                <div className="size-10 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto" />
                <p className="text-sm font-semibold text-ink-muted">Loading...</p>
              </div>
            </div>
          }
        >
          <VerifyEmailForm />
        </Suspense>
      </section>
      <SafetyStrip />
    </>
  );
}
