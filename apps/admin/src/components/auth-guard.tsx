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
    } else if (status === "authenticated") {
      setRedirecting(false);
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && !hasRequiredRole) {
      setRedirecting(true);
      router.push("/unauthorized");
    }
  }, [status, hasRequiredRole, router]);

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
