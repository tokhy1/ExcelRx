"use client";

import Link from "next/link";
import { authActions } from "@/lib/auth-store";
import { useRouter } from "next/navigation";
import { getApiUrl } from "@/lib/api-client";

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
    <div className="min-h-screen flex items-center justify-center bg-surface-cool">
      <div className="text-center bg-white p-8 rounded-xl shadow-card max-w-md">
        <h1 className="text-5xl font-bold text-error mb-4">403</h1>
        <p className="text-xl font-semibold mb-2">Access Denied</p>
        <p className="text-sm text-text-secondary mb-6">
          You do not have permission to access this page. Admin access is restricted to SuperAdmin, Admin, Doctor, and Pharmacist roles.
        </p>
        <div className="flex flex-col gap-3">
          <Link
            href="/login"
            className="w-full px-6 py-2 border border-gray-200 text-text rounded-lg hover:bg-gray-50 transition-colors inline-block text-center"
          >
            Go Back
          </Link>
          <button
            onClick={handleLogout}
            className="w-full px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
          >
            Sign Out
          </button>
        </div>
        <p className="text-xs text-text-muted mt-6">
          Believe this is a mistake? <Link href="mailto:admin@excelrx.com" className="text-primary hover:underline">Contact Admin</Link>
        </p>
      </div>
    </div>
  );
}
