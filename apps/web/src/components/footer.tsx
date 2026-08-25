import Link from "next/link";
import { FeatureFlag } from "./feature-flag";

export function Footer() {
  return (
    <footer className="bg-white border-t border-gray-100 mt-auto">
      <div className="container-page">
        <div className="py-12 lg:py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
          <div className="lg:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L12 22" />
                  <path d="M2 12L22 12" />
                </svg>
              </div>
              <span className="font-display text-lg font-bold text-text-primary">
                Excel<span className="text-primary">Rx</span>
              </span>
            </Link>
            <p className="text-sm text-text-secondary leading-relaxed mb-4">
              Your trusted online pharmacy. GPhC-registered and MHRA-compliant, delivering expert healthcare across the UK.
            </p>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-primary/5 rounded-lg">
                <svg className="w-4 h-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="12" cy="12" r="10" />
                </svg>
                <span className="text-xs font-medium text-primary">GPhC Registered</span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-primary/5 rounded-lg">
                <svg className="w-4 h-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="text-xs font-medium text-primary">MHRA Approved</span>
              </div>
            </div>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-text-primary uppercase tracking-wider mb-4">
              Shop
            </h4>
            <ul className="space-y-2.5">
              <li><Link href="/treatments" className="text-sm text-text-secondary hover:text-primary transition-colors">Treatments</Link></li>
              <li><Link href="/products" className="text-sm text-text-secondary hover:text-primary transition-colors">All Products</Link></li>
              <li><Link href="/products?category=hair-loss" className="text-sm text-text-secondary hover:text-primary transition-colors">Hair Loss</Link></li>
              <li><Link href="/products?category=sexual-health" className="text-sm text-text-secondary hover:text-primary transition-colors">Sexual Health</Link></li>
              <li><Link href="/products?category=skin-care" className="text-sm text-text-secondary hover:text-primary transition-colors">Skin Care</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-text-primary uppercase tracking-wider mb-4">
              Support
            </h4>
            <ul className="space-y-2.5">
              <li><Link href="/about" className="text-sm text-text-secondary hover:text-primary transition-colors">About Us</Link></li>
              <li><FeatureFlag name="blog"><Link href="/blog" className="text-sm text-text-secondary hover:text-primary transition-colors">Health Blog</Link></FeatureFlag></li>
              <li><a href="mailto:support@excelrx.com" className="text-sm text-text-secondary hover:text-primary transition-colors">Contact Us</a></li>
              <li><a href="tel:+442012345678" className="text-sm text-text-secondary hover:text-primary transition-colors">020 1234 5678</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-text-primary uppercase tracking-wider mb-4">
              Legal
            </h4>
            <ul className="space-y-2.5">
              <li><Link href="/privacy-policy" className="text-sm text-text-secondary hover:text-primary transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="text-sm text-text-secondary hover:text-primary transition-colors">Terms & Conditions</Link></li>
              <li><Link href="/cookie-policy" className="text-sm text-text-secondary hover:text-primary transition-colors">Cookie Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-100 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-text-muted">
              &copy; {new Date().getFullYear()} ExcelRx Pharmacy Ltd. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-text-muted">
              <span>GPhC Reg: 9876543</span>
              <span className="hidden sm:inline">&bull;</span>
              <span>MHRA Reg: EXR12345</span>
              <span className="hidden sm:inline">&bull;</span>
              <span>Company No. 12345678</span>
              <span className="hidden sm:inline">&bull;</span>
              <span>VAT: GB 123 4567 89</span>
            </div>
          </div>
          <p className="text-[11px] text-text-muted mt-3 text-center sm:text-left">
            ExcelRx Pharmacy Ltd, 123 Harley Street, London, W1G 6AX. Medicines are not toys. Always read the label.
          </p>
        </div>
      </div>
    </footer>
  );
}
