import Link from "next/link";
import Image from "next/image";
import { companyData, footerColumns, footerNav } from "@excelrx/utils/client";
import { getPublicMediaUrl } from "@excelrx/storage/client";
import { FacebookIcon, InstagramIcon, LinkedinIcon, TwitterIcon } from "@excelrx/ui";

export function Footer() {
  return (
    <footer className="bg-primary-brand text-surface-brand mt-auto">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between pb-12 border-b border-surface-brand/15">
          <Link href="/" aria-label="Excel Rx home">
            <Image
              src="/logos/Logo 2.svg"
              alt="Excel Rx"
              width={140}
              height={48}
              className="h-10 w-auto sm:h-12"
            />
          </Link>
          <div className="flex items-center gap-4 text-surface-brand/80">
            <span className="text-sm font-semibold">Connect with us:</span>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="p-2 rounded-full bg-surface-brand/10 hover:bg-accent-brand hover:text-ink-primary transition-colors"
            >
              <FacebookIcon className="size-4" />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="p-2 rounded-full bg-surface-brand/10 hover:bg-accent-brand hover:text-ink-primary transition-colors"
            >
              <InstagramIcon className="size-4" />
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn"
              className="p-2 rounded-full bg-surface-brand/10 hover:bg-accent-brand hover:text-ink-primary transition-colors"
            >
              <LinkedinIcon className="size-4" />
            </a>
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Twitter / X"
              className="p-2 rounded-full bg-surface-brand/10 hover:bg-accent-brand hover:text-ink-primary transition-colors"
            >
              <TwitterIcon className="size-4" />
            </a>
          </div>
        </div>

        {/* 3-Column Regulatory Sections */}
        <div className="grid gap-12 pt-12 lg:grid-cols-3">
          {footerColumns.map((column) => (
            <div key={column.heading}>
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-accent-soft">
                {column.heading}
              </h2>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-surface-brand/85">
                {column.lines.map((line, i) => (
                  <p key={i}>
                    {line.bold && <span className="font-bold text-surface-brand">{line.text}</span>}
                    {!line.bold && line.text}
                    {line.linkHref && line.linkText && (
                      <a
                        href={line.linkHref}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-accent-brand underline-offset-2 hover:text-accent-soft"
                      >
                        {line.linkText}
                      </a>
                    )}
                    {line.linkHref && line.linkText && "."}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Legal and Information Navigation */}
        <nav className="mt-14 border-t border-surface-brand/15 pt-8" aria-label="Footer Navigation">
          <ul className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {footerNav.map((link) =>
              "to" in link ? (
                <li key={link.label}>
                  <Link
                    href={link.to}
                    className="text-sm text-surface-brand/75 transition-colors hover:text-accent-soft"
                  >
                    {link.label}
                  </Link>
                </li>
              ) : (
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
              )
            )}
          </ul>
        </nav>

        {/* Bottom Legal Notices */}
        <div className="mt-12 border-t border-surface-brand/15 pt-8 text-sm text-surface-brand/70">
          <p>
            © {new Date().getFullYear()} Excel Medicine Ltd, trading as Excel Rx. Registered in Wales, company number{" "}
            {companyData.registration.companyNumber}.
          </p>
          <p className="mt-2">
            Registered pharmacy: {companyData.address}. Registered office: {companyData.registeredOffice}.
            ICO reference: {companyData.registration.ico}.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
