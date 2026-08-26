import "./global.css";

import type { Metadata } from "next";

import { AuthProvider } from "@/providers/auth-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CookieConsent } from "@/components/cookie-consent";
import { JsonLd } from "@/components/json-ld";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ExcelRx — UK Online Pharmacy",
    template: "%s | ExcelRx",
  },
  description:
    "GPhC-registered online pharmacy. Expert medical consultations, prescriptions, and treatments delivered discreetly across the UK.",
  applicationName: "ExcelRx",
  keywords: [
    "online pharmacy",
    "UK pharmacy",
    "GPhC registered pharmacy",
    "prescriptions online",
    "consultation",
    "treatments",
    "hair loss",
    "sexual health",
    "skin care",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName: "ExcelRx",
    title: "ExcelRx — UK Online Pharmacy",
    description:
      "GPhC-registered online pharmacy. Expert medical consultations, prescriptions, and treatments delivered discreetly across the UK.",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "ExcelRx — UK Online Pharmacy",
    description:
      "GPhC-registered online pharmacy. Expert medical consultations, prescriptions, and treatments delivered discreetly across the UK.",
    site: "@ExcelRx",
  },
  robots: {
    index: true,
    follow: true,
  },
};

const orgLd = {
  "@context": "https://schema.org",
  "@type": "MedicalOrganization",
  "@id": `${SITE_URL}/#organization`,
  name: "ExcelRx Pharmacy Ltd",
  url: SITE_URL,
  description:
    "GPhC-registered online pharmacy providing expert medical consultations, prescriptions and treatments delivered discreetly across the UK.",
  email: "support@excelrx.com",
  telephone: "+442012345678",
  address: {
    "@type": "PostalAddress",
    streetAddress: "123 Harley Street",
    addressLocality: "London",
    postalCode: "W1G 6AX",
    addressCountry: "GB",
  },
  medicalSpecialty: ["Pharmacy"],
};

const isLaunched = process.env.FEATURE_PUBLIC_LAUNCH === "true";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
        <body className="font-body bg-surface-warm text-text-primary min-h-screen flex flex-col">
          <JsonLd data={orgLd} />
          <AuthProvider>
            {isLaunched ? (
              <>
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-white focus:text-primary focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  Skip to content
                </a>
                <Header />
                <main id="main-content" className="flex-1">{children}</main>
                <Footer />
                <CookieConsent />
              </>
            ) : (
              children
            )}
          </AuthProvider>
        </body>
    </html>
  );
}
