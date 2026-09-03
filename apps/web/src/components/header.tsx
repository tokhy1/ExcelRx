"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { companyData, externalLinks } from "@excelrx/utils/client";
import { useAuth, authActions } from "@/lib/auth-store";
import { useCartCount } from "@/lib/cart-store";
import { apiFetch } from "@/lib/api-client";
import { getPublicMediaUrl } from "@/lib/image";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@excelrx/ui";
import { User, ClipboardList, ShoppingBag, LogOut, Menu, X, ShoppingCart } from "lucide-react";

const navLinks = [
  { label: "Treatments", href: "/treatments" },
  { label: "Products", href: "/products" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Blog", href: "/blog" },
  { label: "About us", href: "/about" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact", href: "/contact" },
];

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { user, status } = useAuth();
  const cartCount = useCartCount();

  const logoSrc = getPublicMediaUrl("public/logos/Logo 1.svg") || "/logos/Logo 1.svg";

  const isHowItWorks = pathname === "/how-it-works";
  const [hideInCinematic, setHideInCinematic] = useState(isHowItWorks);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Section-aware visibility for How It Works cinematic section
  useEffect(() => {
    if (!isHowItWorks) {
      setHideInCinematic(false);
      return;
    }

    setHideInCinematic(true);

    const checkVisibility = () => {
      const section = document.getElementById("how-it-works-cinematic-section");
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const isPastSection = rect.bottom <= 0;
      setHideInCinematic(!isPastSection);
    };

    checkVisibility();
    window.addEventListener("scroll", checkVisibility, { passive: true });
    window.addEventListener("resize", checkVisibility, { passive: true });

    return () => {
      window.removeEventListener("scroll", checkVisibility);
      window.removeEventListener("resize", checkVisibility);
    };
  }, [isHowItWorks]);

  const handleLogout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // cookie cleared regardless
    }
    authActions.clearAuth();
    window.location.href = "/login";
  }, []);

  const initials = user
    ? `${user.firstName?.charAt(0) ?? ""}${user.lastName?.charAt(0) ?? ""}`.toUpperCase()
    : "";

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-transform duration-500 ease-out ${
        hideInCinematic
          ? "-translate-y-full pointer-events-none opacity-0"
          : "translate-y-0 pointer-events-auto opacity-100"
      }`}
    >
      {/* Top marquee announcement bar */}
      <div className="overflow-hidden bg-primary-brand text-surface-brand text-xs sm:text-sm">
        <div className="flex w-full">
          <div className="flex w-max animate-marquee items-center py-1.5 hover:[animation-play-state:paused]">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center">
                <span className="mx-6 whitespace-nowrap">
                  Registered pharmacy {companyData.registration.gphc}.{" "}
                  <a
                    href={externalLinks.gphcHome}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-accent-brand underline-offset-2 hover:text-accent-soft"
                  >
                    Regulated by the General Pharmaceutical Council
                  </a>
                  . Superintendent Pharmacist {companyData.superintendent.name}.
                </span>
                <span className="text-accent-brand" aria-hidden="true">✦</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main navigation */}
      <div
        className={`transition-all duration-300 ${
          scrolled || open
            ? "bg-surface-brand/90 shadow-sm backdrop-blur-md border-b border-ink-muted/10"
            : "bg-transparent shadow-none border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center" aria-label="Excel Rx home">
            <Image src={logoSrc} alt="Excel Rx" width={140} height={48} priority className="h-10 w-auto sm:h-12" />
          </Link>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || (link.href !== "/" && pathname?.startsWith(link.href));
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`text-sm font-semibold transition-colors hover:text-accent-brand ${
                    isActive ? "text-accent-brand font-bold" : "text-ink-primary"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-4 lg:flex">
            {/* Cart link badge */}
            <Link
              href="/cart"
              aria-label={`Shopping cart with ${cartCount} items`}
              className="relative p-2 text-ink-primary hover:text-accent-brand transition-colors"
            >
              <ShoppingCart className="size-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-brand px-1 text-[10px] font-bold text-ink-primary">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>

            {status === "loading" ? (
              <div className="h-9 w-20 bg-slate-200 animate-pulse rounded-full" />
            ) : status === "authenticated" && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-2 rounded-full border border-slate-200 bg-surface-light px-3 py-1.5 text-sm font-bold text-ink-primary hover:border-accent-brand transition-colors outline-none">
                  <div className="flex size-7 items-center justify-center rounded-full bg-primary-brand text-xs font-bold text-surface-brand">
                    {initials || "U"}
                  </div>
                  <span>{user.firstName}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <p className="font-bold text-ink-primary">{user.firstName} {user.lastName}</p>
                    <p className="text-xs text-ink-muted lowercase truncate">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/account" className="w-full flex items-center gap-2">
                      <User className="size-4" />
                      <span>My Account</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/account/consultations" className="w-full flex items-center gap-2">
                      <ClipboardList className="size-4" />
                      <span>My Consultations</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/account/orders" className="w-full flex items-center gap-2">
                      <ShoppingBag className="size-4" />
                      <span>My Orders</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600 focus:bg-red-50">
                    <LogOut className="size-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-semibold text-ink-primary transition-colors hover:text-accent-brand"
                >
                  Sign in
                </Link>
                <Link
                  href="/treatments"
                  className="rounded-full bg-primary-brand px-5 py-2.5 text-sm font-bold text-surface-brand shadow-sm transition-all hover:bg-accent-brand hover:text-ink-primary"
                >
                  Start a consultation
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu and cart */}
          <div className="flex items-center gap-2 lg:hidden">
            <Link
              href="/cart"
              aria-label={`Shopping cart with ${cartCount} items`}
              className="relative p-2 text-ink-primary hover:text-accent-brand transition-colors"
            >
              <ShoppingCart className="size-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-brand px-1 text-[10px] font-bold text-ink-primary">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="rounded-lg p-2 text-ink-primary hover:bg-slate-100 transition-colors"
              aria-expanded={open}
              aria-label="Toggle menu"
            >
              {open ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown drawer */}
        {open && (
          <nav className="border-t border-slate-200 bg-surface-brand px-4 pb-6 pt-2 lg:hidden shadow-xl" aria-label="Mobile">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="block border-b border-slate-100 py-3 text-base font-semibold text-ink-primary hover:text-accent-brand"
              >
                {link.label}
              </Link>
            ))}

            {status === "authenticated" && user ? (
              <div className="pt-3 space-y-2">
                <Link
                  href="/account"
                  onClick={() => setOpen(false)}
                  className="block py-2.5 text-base font-semibold text-ink-primary"
                >
                  My Account ({user.firstName})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="block w-full text-left py-2.5 text-base font-semibold text-red-600"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="pt-3 space-y-3">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="block py-2.5 text-base font-semibold text-ink-primary"
                >
                  Sign in
                </Link>
                <Link
                  href="/treatments"
                  onClick={() => setOpen(false)}
                  className="block rounded-full bg-primary-brand px-5 py-3 text-center text-base font-bold text-surface-brand"
                >
                  Start a consultation
                </Link>
              </div>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}

export default Header;
