import Link from "next/link";
import { AuthButtons, MobileMenuToggle } from "./auth-buttons";
import { NavLink } from "./nav-link";
import { FeatureFlag } from "./feature-flag";
import { CartBadge } from "./cart-badge";

const navItems = [
  { id: "treatments", url: "/treatments", label: "Treatments" },
  { id: "products", url: "/products", label: "Products" },
  { id: "blog", url: "/blog", label: "Blog" },
  { id: "about", url: "/about", label: "About" },
  { id: "faq", url: "/faq", label: "FAQ" },
];

export async function Header() {

  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-100">
      <div className="container-page">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center transition-transform group-hover:scale-105">
              <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L12 22" />
                <path d="M2 12L22 12" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="font-display text-xl font-bold text-text-primary tracking-tight leading-none">
                Excel<span className="text-primary">Rx</span>
              </span>
              <span className="text-[10px] text-text-muted font-medium tracking-wider uppercase leading-none mt-0.5">
                Pharmacy
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item: any) =>
              item.id === "blog" ? (
                <FeatureFlag key={item.id} name="blog">
                  <NavLink href={item.url} label={item.label} />
                </FeatureFlag>
              ) : (
                <NavLink key={item.id} href={item.url} label={item.label} />
              ),
            )}
          </nav>

          <div className="hidden lg:flex items-center gap-2 sm:gap-3">
            <CartBadge className="px-2" />
            <AuthButtons />
            <Link
              href="/products"
              className="hidden lg:inline-flex btn-outline text-sm py-2.5 px-5"
            >
              Shop Now
            </Link>
          </div>

          <div className="flex lg:hidden items-center gap-2">
            <MobileMenuToggle />
          </div>
        </div>
      </div>
</header>  );
}
