"use client";

import { useAuth, authActions } from "@/lib/auth-store";
import { getApiUrl } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Avatar,
  AvatarFallback,
} from "@excelrx/ui";
import { User, Settings, LogOut, Shield } from "lucide-react";

export function ProfileDropdown() {
  const { user } = useAuth();
  const router = useRouter();

  async function logout() {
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

  const initials = `${user?.firstName?.[0] || "U"}${user?.lastName?.[0] || ""}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="User menu"
          className="relative flex size-10 items-center justify-center rounded-2xl bg-primary-brand text-surface-brand font-bold text-sm shadow-sm transition-all hover:ring-2 hover:ring-accent-brand/40 focus:outline-none focus:ring-2 focus:ring-accent-brand"
        >
          <Avatar className="size-10 bg-primary-brand text-surface-brand">
            <AvatarFallback className="bg-primary-brand text-surface-brand font-bold text-sm">
              {initials}
            </AvatarFallback>
          </Avatar>
          <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-64 p-2 rounded-2xl border-slate-200 shadow-xl" align="end">
        <DropdownMenuLabel className="p-3 font-normal">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary-brand text-surface-brand font-bold text-sm">
                {initials}
              </div>
              <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <div className="flex flex-1 flex-col min-w-0">
              <span className="text-sm font-extrabold text-ink-primary truncate">
                {user?.firstName} {user?.lastName}
              </span>
              <span className="text-xs text-ink-muted truncate">
                {user?.email}
              </span>
              <div className="mt-1 flex flex-wrap gap-1">
                {user?.roles?.map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1 rounded-full bg-accent-brand/10 px-2 py-0.5 text-[10px] font-bold text-accent-brand"
                  >
                    <Shield className="size-2.5" />
                    {role}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator className="my-1 border-slate-100" />

        <DropdownMenuGroup className="space-y-0.5">
          <DropdownMenuItem asChild className="rounded-xl px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-50 cursor-pointer">
            <Link href="/settings" className="flex items-center gap-2.5">
              <Settings className="size-4 text-ink-muted" />
              <span>System Settings</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="rounded-xl px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-50 cursor-pointer">
            <Link href="/audit-logs" className="flex items-center gap-2.5">
              <User className="size-4 text-ink-muted" />
              <span>Audit Activity</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="my-1 border-slate-100" />

        <DropdownMenuItem
          onClick={logout}
          className="rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer flex items-center gap-2.5"
        >
          <LogOut className="size-4 text-rose-500" />
          <span>Sign Out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default ProfileDropdown;
