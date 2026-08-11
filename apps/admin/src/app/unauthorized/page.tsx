"use client";

import Link from "next/link";
import { authActions } from "@/lib/auth-store";
import { useRouter } from "next/navigation";

export default function UnauthorizedPage() {
  const router = useRouter();

  async function handleLogout() {
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {}
    authActions.clearAuth();
    router.push("/login");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-cool">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-error mb-4">403</h1>
        <p className="text-lg text-text-secondary mb-2">You do not have permission to access this page.</p>
        <p className="text-sm text-text-muted mb-6">
          Admin access is restricted to SuperAdmin, Admin, Doctor, and Pharmacist roles.
        </p>
        <button
          onClick={handleLogout}
          className="inline-block px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
