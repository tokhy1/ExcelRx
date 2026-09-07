"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-store";

export function AuthGuard({
  children,
  requiredRoles,
  requiredPermissions,
}: {
  children: React.ReactNode;
  requiredRoles?: string[];
  requiredPermissions?: string[];
}) {
  const { user, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [redirecting, setRedirecting] = useState(false);

  const hasRequiredRole =
    !requiredRoles ||
    requiredRoles.length === 0 ||
    (user ? requiredRoles.some((role) => user.roles.includes(role)) : false);

  const hasRequiredPermission =
    !requiredPermissions ||
    requiredPermissions.length === 0 ||
    (user?.permissions
      ? requiredPermissions.some((perm) => user.permissions?.includes(perm))
      : user
        ? hasRequiredRole
        : false);

  const isAuthorized = hasRequiredRole && hasRequiredPermission;

  useEffect(() => {
    if (status === "guest") {
      setRedirecting(true);
      router.push("/login");
    } else if (status === "authenticated" && user) {
      const isStaff = user.roles?.some((role) =>
        ["SuperAdmin", "Admin", "Doctor", "Pharmacist", "Support"].includes(role),
      );

      if (!user.emailVerified) {
        setRedirecting(true);
        router.push("/verify-email");
      } else if (user.mustChangePassword) {
        setRedirecting(true);
        router.push("/change-password");
      } else if (isStaff && !user.mfaEnabled) {
        setRedirecting(true);
        router.push("/setup-mfa");
      } else if (!isAuthorized) {
        setRedirecting(true);
        router.push("/unauthorized");
      } else {
        setRedirecting(false);
      }
    }
  }, [status, user, isAuthorized, router]);

  useEffect(() => {
    if (redirecting && status === "authenticated") {
      setRedirecting(false);
    }
  }, [pathname]);

  if (redirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-brand p-4">
        <div className="text-center p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-xl max-w-sm w-full mx-auto animate-fade-in">
          <div className="w-12 h-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto mb-4" />
          <h2 className="text-base font-extrabold text-ink-primary">ExcelRx Admin Portal</h2>
          <p role="alert" className="text-xs text-ink-muted mt-1">Redirecting...</p>
        </div>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-brand p-4">
        <div className="text-center p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-xl max-w-sm w-full mx-auto animate-fade-in">
          <div className="w-12 h-12 rounded-full border-4 border-accent-brand/20 border-t-accent-brand animate-spin mx-auto mb-4" />
          <h2 className="text-base font-extrabold text-ink-primary">ExcelRx Admin Portal</h2>
          <p role="alert" className="text-xs text-ink-muted mt-1">Verifying staff credentials...</p>
        </div>
      </div>
    );
  }

  if (status === "authenticated" && !hasRequiredRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-brand p-4">
        <div className="text-center p-8 rounded-3xl bg-surface-light border border-slate-200 shadow-xl max-w-sm w-full mx-auto animate-fade-in">
          <div className="w-12 h-12 rounded-full border-4 border-rose-500/20 border-t-rose-500 animate-spin mx-auto mb-4" />
          <h2 className="text-base font-extrabold text-ink-primary">Access Restricted</h2>
          <p role="alert" className="text-xs text-ink-muted mt-1">Redirecting to authorization check...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
