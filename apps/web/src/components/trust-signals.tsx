import Link from "next/link";

function LockIcon() {
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="11" width="16" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function Star({ filled = true }: { filled?: boolean }) {
  return (
    <svg className={`w-3.5 h-3.5 ${filled ? "text-warning" : "text-gray-300"}`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2l2.9 6.3 6.6.7-4.9 4.5 1.4 6.5L12 17.8 6 20.5l1.4-6.5L2.5 9l6.6-.7L12 2z" />
    </svg>
  );
}

export function TrustSignals({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-secondary ${className}`}>
      <span className="inline-flex items-center gap-1.5 text-primary font-medium">
        <ShieldIcon /> GPhC-registered pharmacy
      </span>
      <span className="text-text-muted">•</span>
      <span className="inline-flex items-center gap-1.5">
        <LockIcon /> SSL secure checkout
      </span>
      <span className="text-text-muted">•</span>
      <span className="inline-flex items-center gap-1.5">
        <span className="flex">
          <Star /><Star /><Star /><Star /><Star />
        </span>
        <span className="text-text-secondary">4.9/5 on Trustpilot</span>
      </span>
      <span className="text-text-muted">•</span>
      <Link href="/about" className="hover:text-primary transition-colors">MHRA-approved</Link>
    </div>
  );
}
