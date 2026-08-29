"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-store";

export function AuthGuard({ children, requiredRoles }: { children: React.ReactNode; requiredRoles?: string[] }) {
  const { user, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [redirecting, setRedirecting] = useState(false);
  const hasRequiredRole =
    !requiredRoles || requiredRoles.length === 0 || (user ? requiredRoles.some((role) => user.roles.includes(role)) : false);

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
      } else if (!hasRequiredRole) {
        setRedirecting(true);
        router.push("/unauthorized");
      } else {
        setRedirecting(false);
      }
    }
  }, [status, user, hasRequiredRole, router]);

  useEffect(() => {
    if (redirecting && status === "authenticated") {
      setRedirecting(false);
    }
  }, [pathname]);

  if (redirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-cool">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p role="alert" className="text-text-secondary">Redirecting...</p>
        </div>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-cool">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p role="alert" className="text-text-secondary">Loading...</p>
        </div>
      </div>
    );
  }

  if (status === "authenticated" && !hasRequiredRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-cool">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p role="alert" className="text-text-secondary">Redirecting...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
