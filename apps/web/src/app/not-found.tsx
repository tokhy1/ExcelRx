import Link from "next/link";
import { ArrowRight, Home, Phone, HelpCircle } from "lucide-react";

export const dynamic = "force-static";

export default function NotFound() {
  return (
    <section className="flex min-h-[65vh] items-center justify-center bg-surface-brand py-20">
      <div className="mx-auto max-w-2xl px-4 text-center">
        <span className="inline-flex items-center rounded-full bg-accent-brand/10 px-4 py-1 text-xs font-mono font-extrabold uppercase tracking-[0.22em] text-accent-brand">
          Error 404
        </span>
        <h1 className="mt-6 text-4xl font-extrabold text-ink-primary sm:text-5xl">
          Page not found
        </h1>
        <p className="mt-4 text-base text-ink-secondary sm:text-lg max-w-md mx-auto leading-relaxed">
          The page or medication link you are looking for does not exist, has been moved, or is temporarily unavailable.
        </p>

        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-7 py-3.5 text-sm font-bold text-surface-brand shadow-md transition-all hover:bg-accent-brand hover:text-ink-primary"
          >
            <Home className="size-4" />
            <span>Go to Homepage</span>
          </Link>
          <Link
            href="/treatments"
            className="inline-flex items-center gap-2 rounded-full border-2 border-primary-brand/20 px-7 py-3.5 text-sm font-bold text-ink-primary transition-all hover:border-accent-brand hover:text-accent-brand"
          >
            <span>View Treatments</span>
            <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-full border-2 border-primary-brand/20 px-7 py-3.5 text-sm font-bold text-ink-primary transition-all hover:border-accent-brand hover:text-accent-brand"
          >
            <Phone className="size-4" />
            <span>Contact Us</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
