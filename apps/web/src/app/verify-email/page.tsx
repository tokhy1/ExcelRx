"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function VerifyEmailForm() {
  const params = useSearchParams();
  const token = params?.get("token") || "";
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) { setStatus("error"); setMessage("No verification token found. Please use the link from your email."); return; }
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        if (res.ok) { setStatus("success"); setMessage("Your email has been verified. You can now log in."); } else {
          const data = await res.json().catch(() => ({}));
          setStatus("error");
          setMessage(data.detail || data.message || "Verification failed. The link may have expired.");
        }
      })
      .catch(() => { setStatus("error"); setMessage("Network error. Is the API running?"); });
  }, [token]);

  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-surface-warm">
      <div className="w-full max-w-md mx-4 text-center">
        <div className="bg-white rounded-2xl shadow-card p-8">
          {status === "loading" && (
            <>
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 animate-pulse">
                <svg className="w-8 h-8 text-primary animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
              </div>
              <h2 className="font-display text-xl font-bold text-text-primary mb-2">Verifying your email</h2>
              <p className="text-text-secondary">Please wait...</p>
            </>
          )}
          {status === "success" && (
            <>
              <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
                <svg className="w-10 h-10 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              </div>
              <h2 className="font-display text-2xl font-bold text-text-primary mb-2">Congratulations! 🎉</h2>
              <p className="text-text-secondary mb-1">Your email has been verified successfully.</p>
              <p className="text-text-muted text-sm mb-6">Your account is now active and ready to use.</p>
              <Link href="/login" className="btn-primary inline-flex">Continue to Login</Link>
            </>
          )}
          {status === "error" && (
            <>
              <div className="w-16 h-16 rounded-full bg-error/10 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-error" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </div>
              <h2 className="font-display text-xl font-bold text-text-primary mb-2">Verification failed</h2>
              <p className="text-text-secondary mb-6">{message}</p>
              <Link href="/register" className="btn-outline inline-flex">Back to Register</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] flex items-center justify-center bg-surface-warm"><div className="text-text-secondary">Loading...</div></div>}>
      <VerifyEmailForm />
    </Suspense>
  );
}
