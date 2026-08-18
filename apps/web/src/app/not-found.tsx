import Link from "next/link";

export const dynamic = "force-static";

export default function NotFound() {
  return (
    <div className="bg-surface-warm min-h-[70vh]">
      <div className="container-page py-16 text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary mb-3">404</p>
        <h1 className="font-display text-display-sm font-bold text-text-primary mb-4">Page not found</h1>
        <p className="text-text-secondary max-w-xl mx-auto mb-8">
          The page you are looking for does not exist or is no longer available.
        </p>
        <Link href="/" className="btn-primary inline-flex">
          Return home
        </Link>
      </div>
    </div>
  );
}
