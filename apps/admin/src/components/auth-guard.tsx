"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-store";

export function AuthGuard({ children, requiredRoles }: { children: React.ReactNode; requiredRoles?: string[] }) {
  const { user, status } = useAuth();
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (status === "guest") {
      setRedirecting(true);
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && requiredRoles && requiredRoles.length > 0 && user) {
      const hasRole = requiredRoles.some((r) => user.roles.includes(r));
      if (!hasRole) {
        setRedirecting(true);
        router.push("/unauthorized");
      }
    }
  }, [status, user, requiredRoles, router]);

  if (redirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-cool">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Redirecting...</p>
        </div>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-cool">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
          <p className="text-text-secondary">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
