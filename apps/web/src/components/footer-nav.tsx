"use client";

import Link from "next/link";
import { footerNav } from "@excelrx/utils/client";
import { openConsentPreferences } from "@/lib/consent";

export function FooterNav() {
  return (
    <nav className="mt-14 border-t border-surface-brand/15 pt-8" aria-label="Footer Navigation">
      <ul className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {footerNav.map((link) => {
          // "Cookie preferences" opens the consent panel in-page instead of navigating
          if ("to" in link && link.label === "Cookie preferences") {
            return (
              <li key={link.label}>
                <button
                  type="button"
                  onClick={() => openConsentPreferences()}
                  className="text-sm text-surface-brand/75 transition-colors hover:text-accent-soft text-left"
                >
                  {link.label}
                </button>
              </li>
            );
          }

          if ("to" in link) {
            return (
              <li key={link.label}>
                <Link
                  href={link.to}
                  className="text-sm text-surface-brand/75 transition-colors hover:text-accent-soft"
                >
                  {link.label}
                </Link>
              </li>
            );
          }

          return (
            <li key={link.label}>
              <a
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-surface-brand/75 transition-colors hover:text-accent-soft"
              >
                {link.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default FooterNav;
