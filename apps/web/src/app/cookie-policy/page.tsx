import type { Metadata } from "next";
import Link from "next/link";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "How ExcelRx uses cookies and similar technologies, and how you can manage your preferences.",
  alternates: { canonical: `${SITE_URL}/cookie-policy` },
  robots: { index: true, follow: true },
};

const categories = [
  {
    name: "Strictly Necessary",
    example: "Session authentication, security, load balancing",
    description:
      "Required for the site to function. They keep you signed in, secure your session, and remember items in your basket. These cannot be switched off.",
  },
  {
    name: "Analytics",
    example: "Anonymous usage measurement (e.g. page views)",
    description:
      "Help us understand how visitors use the site so we can improve it. All data is aggregated and anonymous.",
  },
  {
    name: "Marketing",
    example: "Campaign attribution, remarketing",
    description:
      "Used to deliver relevant messages and measure the effectiveness of our campaigns. We only set these with your consent.",
  },
];

export default function CookiePolicyPage() {
  return (
    <main className="container-page py-12 max-w-3xl">
      <h1 className="font-display text-3xl font-bold text-text-primary mb-4">
        Cookie Policy
      </h1>
      <p className="text-sm text-text-muted mb-8">
        Last updated: {new Date().getFullYear()}
      </p>

      <p className="text-text-secondary leading-relaxed mb-6">
        ExcelRx Pharmacy Ltd (&ldquo;ExcelRx&rdquo;, &ldquo;we&rdquo;) uses cookies
        and similar technologies to operate our website, keep your account secure,
        and understand how our service is used. This policy explains what we use and
        the choices you have.
      </p>

      <p className="text-text-secondary leading-relaxed mb-8">
        You can change or withdraw your consent at any time via the &ldquo;Cookie
        Preferences&rdquo; link in the footer or the consent banner. For broader data
        rights, see our{" "}
        <Link href="/privacy-policy" className="text-primary hover:underline">
          Privacy Policy
        </Link>{" "}
        and our{" "}
        <Link href="/terms" className="text-primary hover:underline">
          Terms &amp; Conditions
        </Link>
        .
      </p>

      <div className="space-y-6">
        {categories.map((c) => (
          <section
            key={c.name}
            className="border border-gray-100 rounded-2xl p-5 bg-white"
          >
            <h2 className="font-display text-lg font-semibold text-text-primary mb-1">
              {c.name} Cookies
            </h2>
            <p className="text-xs text-text-muted mb-2">Examples: {c.example}</p>
            <p className="text-sm text-text-secondary leading-relaxed">
              {c.description}
            </p>
          </section>
        ))}
      </div>

      <h2 className="font-display text-xl font-semibold text-text-primary mt-10 mb-3">
        Managing cookies
      </h2>
      <p className="text-text-secondary leading-relaxed">
        Most browsers let you refuse or delete cookies. Please note that disabling
        strictly necessary cookies may break core functionality such as signing in
        or completing checkout. For guidance, visit your browser&rsquo;s help pages.
      </p>

      <h2 className="font-display text-xl font-semibold text-text-primary mt-10 mb-3">
        Contact
      </h2>
      <p className="text-text-secondary leading-relaxed">
        Questions about this policy or your data can be sent to{" "}
        <a
          href="mailto:data@excelrx.com"
          className="text-primary hover:underline"
        >
          data@excelrx.com
        </a>
        . ExcelRx Pharmacy Ltd, 123 Harley Street, London, W1G 6AX.
      </p>
    </main>
  );
}
