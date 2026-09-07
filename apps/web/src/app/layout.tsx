import "./global.css";

import type { Metadata } from "next";

import { AuthProvider } from "@/providers/auth-provider";
import { ConsentProvider } from "@/providers/consent-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CookieConsent } from "@/components/cookie-consent";
import { JsonLd } from "@/components/json-ld";
import { companyData } from "@excelrx/utils/client";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Excel Rx — UK Registered Online Pharmacy",
    template: "%s | Excel Rx",
  },
  description:
    "Excel Rx is a General Pharmaceutical Council registered pharmacy. Complete an online consultation, reviewed by a GMC registered doctor, with discreet UK delivery.",
  applicationName: "Excel Rx",
  keywords: [
    "online pharmacy",
    "UK pharmacy",
    "GPhC registered pharmacy 9013248",
    "prescriptions online",
    "consultation",
    "treatments",
    "discreet delivery",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName: "Excel Rx",
    title: "Excel Rx — UK Registered Online Pharmacy",
    description:
      "GPhC-registered online pharmacy. Expert medical consultations, prescriptions, and treatments delivered discreetly across the UK.",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Excel Rx — UK Registered Online Pharmacy",
    description:
      "GPhC-registered online pharmacy. Expert medical consultations, prescriptions, and treatments delivered discreetly across the UK.",
    site: "@ExcelRx",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/favicon-32x32.png",
  },
};

const orgLd = {
  "@context": "https://schema.org",
  "@type": "MedicalOrganization",
  "@id": `${SITE_URL}/#organization`,
  name: companyData.legalName,
  legalName: companyData.legalName,
  alternateName: companyData.name,
  url: SITE_URL,
  description: companyData.description,
  email: companyData.email,
  telephone: companyData.phone,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Oak Tree Court, Mulberry Drive, Cardiff Gate Business Park, Pontprennau",
    addressLocality: "Cardiff",
    postalCode: "CF23 8RS",
    addressCountry: "GB",
  },
  medicalSpecialty: ["Pharmacy"],
};

const isLaunched = process.env.FEATURE_PUBLIC_LAUNCH !== "false";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans bg-surface-brand text-ink-primary min-h-screen flex flex-col antialiased">
        <JsonLd data={orgLd} />
        <AuthProvider>
          <ConsentProvider>
            {isLaunched ? (
              <>
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-surface-light focus:text-primary-brand focus:px-4 focus:py-2 focus:rounded-full focus:shadow-md focus:outline-none focus:ring-2 focus:ring-accent-brand"
                >
                  Skip to content
                </a>
                <Header />
                <main id="main-content" className="flex-1">
                  {children}
                </main>
                <Footer />
                <CookieConsent />
              </>
            ) : (
              children
            )}
          </ConsentProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
