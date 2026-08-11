"use client";

import { AuthGuard } from "@/components/auth-guard";
import { AdminSidebar } from "@/components/admin-sidebar";
import { AdminHeader } from "@/components/admin-header";

const ADMIN_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist"];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requiredRoles={ADMIN_ROLES}>
      <div className="flex h-screen overflow-hidden">
        <AdminSidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <AdminHeader />
          <main className="flex-1 overflow-y-auto p-6 bg-surface-cool">{children}</main>
        </div>
      </div>
    </AuthGuard>
  );
}
