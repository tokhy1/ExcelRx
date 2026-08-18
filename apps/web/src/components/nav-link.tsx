"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, label }: { href: string; label: string }) {
  const pathname = usePathname() || "";
  const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));

  return (
    <Link
      href={href}
      className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
        isActive
          ? "text-primary bg-primary/5"
          : "text-text-secondary hover:text-primary hover:bg-primary/5"
      }`}
    >
      {label}
    </Link>
  );
}
